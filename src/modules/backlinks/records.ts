import {
  and,
  count,
  desc,
  eq,
  exists,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  like,
  notExists,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';

import { db } from '@/core/db';
import {
  domainOf,
  FAILURE_REASONS,
  LINK_STATUSES,
  MAX_ADD_BATCH,
  normalizeUrl,
  oneOf,
  OPERATION_STATUSES,
  PROGRESS_BUCKETS,
  PROGRESS_STATUSES,
  type LinkStatus,
  type OperationStatus,
} from '@/config/backlinks';
import {
  backlink,
  userBacklink,
  website,
  websiteBacklink,
  type WebsiteBacklink,
} from '@/config/db/schema';
import { parseCsv } from '@/lib/csv';
import { getUuid } from '@/lib/hash';

import {
  getVisibleBacklink,
  importToMine,
  importUrlsToMine,
  resolveImportBatches,
  resolveSet,
  type LibraryScope,
  type SetSpec,
} from './library';
import {
  BacklinkError,
  chunk,
  IN_CHUNK,
  isHttpUrl,
  str,
  strOrNull,
  writeBatched,
} from './shared';
import { requireWebsite, websiteOptions } from './websites';

export type RecordFilter = {
  websiteId?: string;
  operationStatus?: string;
  progressStatus?: string;
  linkStatus?: string;
  failureReason?: string;
  successfulOnly?: boolean;
  search?: string;
  sourceDomain?: string;
  targetDomain?: string;
  agentOnly?: boolean;
  page: number;
  pageSize: number;
};

/** Records of a soft-deleted website stay hidden until it is restored. */
const websiteNotDeleted = sql`not exists (select 1 from ${website} where ${website.id} = ${websiteBacklink.websiteId} and ${website.deletedAt} is not null)`;

function conditions(
  userId: string,
  f: Omit<RecordFilter, 'page' | 'pageSize'>
) {
  const c: SQL[] = [eq(websiteBacklink.userId, userId), websiteNotDeleted];
  if (f.websiteId) c.push(eq(websiteBacklink.websiteId, f.websiteId));
  if (f.successfulOnly)
    c.push(inArray(websiteBacklink.operationStatus, ['submitted', 'live']));
  if (oneOf(f.operationStatus, OPERATION_STATUSES))
    c.push(eq(websiteBacklink.operationStatus, f.operationStatus));
  else if (oneOf(f.progressStatus, PROGRESS_STATUSES))
    c.push(
      inArray(websiteBacklink.operationStatus, [
        ...PROGRESS_BUCKETS[f.progressStatus],
      ])
    );
  if (f.sourceDomain)
    c.push(like(websiteBacklink.sourceDomain, `%${f.sourceDomain}%`));
  if (f.targetDomain)
    c.push(like(websiteBacklink.targetDomain, `%${f.targetDomain}%`));
  if (oneOf(f.linkStatus, LINK_STATUSES))
    c.push(eq(websiteBacklink.linkStatus, f.linkStatus));
  if (oneOf(f.failureReason, FAILURE_REASONS))
    c.push(eq(websiteBacklink.failureReason, f.failureReason));
  if (f.agentOnly) c.push(isNotNull(websiteBacklink.claimedBy));
  if (f.search) {
    const q = `%${f.search}%`;
    c.push(
      or(
        like(websiteBacklink.targetUrl, q),
        like(websiteBacklink.targetDomain, q),
        like(websiteBacklink.sourceDomain, q),
        like(websiteBacklink.description, q),
        like(websiteBacklink.userNotes, q)
      )!
    );
  }
  return c;
}

export async function listRecords(userId: string, f: RecordFilter) {
  const where = and(...conditions(userId, f));
  const [{ total }] = await db()
    .select({ total: count() })
    .from(websiteBacklink)
    .where(where);
  const list: (WebsiteBacklink & { websiteName: string | null })[] = await db()
    .select({
      ...getTableColumns(websiteBacklink),
      websiteName: website.name,
    })
    .from(websiteBacklink)
    .leftJoin(website, eq(website.id, websiteBacklink.websiteId))
    .where(where)
    .orderBy(desc(websiteBacklink.updatedAt))
    .limit(f.pageSize)
    .offset((f.page - 1) * f.pageSize);

  // Status counts ignore the status filter itself, like the tabs above a list.
  const countRows: { status: string; n: number }[] = await db()
    .select({ status: websiteBacklink.operationStatus, n: count() })
    .from(websiteBacklink)
    .where(
      and(
        ...conditions(userId, {
          ...f,
          operationStatus: undefined,
          progressStatus: undefined,
        })
      )
    )
    .groupBy(websiteBacklink.operationStatus);
  const statusCounts = Object.fromEntries(
    countRows.map((r) => [r.status, r.n])
  ) as Partial<Record<OperationStatus, number>>;

  return { list, total, statusCounts };
}

export async function getRecord(userId: string, id: string) {
  const [row]: WebsiteBacklink[] = await db()
    .select()
    .from(websiteBacklink)
    .where(and(eq(websiteBacklink.id, id), eq(websiteBacklink.userId, userId)))
    .limit(1);
  return row ?? null;
}

type TargetEntry = { id: string | null; link: string };

function successfulTargetQuery(
  userId: string,
  { websiteId, urls }: { websiteId?: string; urls?: string[] } = {}
) {
  const destination = alias(websiteBacklink, 'already_assigned_target');
  const paid = alias(websiteBacklink, 'known_paid_target');
  const catalog = alias(backlink, 'successful_target_catalog');
  const hasLive = sql<number>`max(case when ${websiteBacklink.operationStatus} = 'live' then 1 else 0 end)`;
  const alreadyAdded = websiteId
    ? exists(
        db()
          .select({ id: destination.id })
          .from(destination)
          .where(
            and(
              eq(destination.websiteId, websiteId),
              eq(destination.targetUrl, websiteBacklink.targetUrl)
            )
          )
      )
    : sql`0`;
  const query = db()
    .select({
      link: websiteBacklink.targetUrl,
      id: sql<string | null>`max(${catalog.id})`,
      alreadyAdded: sql<number>`${alreadyAdded}`.as('already_added'),
      hasLive: hasLive.as('has_live'),
      lastSuccess: sql<number>`max(${websiteBacklink.updatedAt})`.as(
        'last_success'
      ),
    })
    .from(websiteBacklink)
    .leftJoin(
      catalog,
      and(
        eq(catalog.id, websiteBacklink.backlinkId),
        eq(catalog.link, websiteBacklink.targetUrl),
        or(eq(catalog.visibility, 'public'), eq(catalog.ownerUserId, userId))
      )
    )
    .where(
      and(
        ...conditions(userId, { successfulOnly: true }),
        notInArray(
          websiteBacklink.targetUrl,
          db()
            .select({ link: paid.targetUrl })
            .from(paid)
            .where(and(eq(paid.userId, userId), eq(paid.failureReason, 'paid')))
        ),
        notExists(
          db()
            .select({ id: backlink.id })
            .from(backlink)
            .leftJoin(
              userBacklink,
              and(
                eq(userBacklink.backlinkId, backlink.id),
                eq(userBacklink.userId, userId)
              )
            )
            .where(
              and(
                eq(backlink.link, websiteBacklink.targetUrl),
                or(
                  eq(backlink.visibility, 'public'),
                  eq(backlink.ownerUserId, userId)
                ),
                or(
                  eq(backlink.costType, 'paid'),
                  eq(backlink.status, 'rejected'),
                  eq(userBacklink.enabled, false)
                )
              )
            )
        ),
        urls
          ? sql`${websiteBacklink.targetUrl} in (select value from json_each(${JSON.stringify(urls)}))`
          : undefined
      )
    )
    .groupBy(websiteBacklink.targetUrl);
  return query;
}

export async function listSuccessfulTargets(
  userId: string,
  websiteId: string | undefined,
  f: { page: number; pageSize: number; search?: string }
) {
  if (websiteId) await requireWebsite(userId, websiteId);
  const matches = successfulTargetQuery(userId, { websiteId }).as(
    'successful_targets'
  );
  const visible = f.search ? like(matches.link, `%${f.search}%`) : undefined;
  const [rows, [result]]: [
    { url: string; hasLive: number; alreadyAdded: number }[],
    { total: number; successfulTotal: number; alreadyAdded: number }[],
  ] = await Promise.all([
    db()
      .select({
        url: matches.link,
        hasLive: matches.hasLive,
        alreadyAdded: matches.alreadyAdded,
      })
      .from(matches)
      .where(visible)
      .orderBy(desc(matches.lastSuccess), matches.link)
      .limit(f.pageSize)
      .offset((f.page - 1) * f.pageSize),
    db()
      .select({
        total: visible
          ? sql<number>`count(case when ${visible} then 1 end)`
          : count(),
        successfulTotal: count(),
        alreadyAdded: sql<number>`count(case when ${matches.alreadyAdded} then 1 end)`,
      })
      .from(matches),
  ]);
  return {
    list: rows.map(({ url, hasLive, alreadyAdded }) => ({
      url,
      status: hasLive ? ('live' as const) : ('submitted' as const),
      ...(websiteId && { alreadyAdded: Boolean(alreadyAdded) }),
    })),
    total: result.total,
    ...(websiteId && {
      successfulTotal: result.successfulTotal,
      alreadyAdded: result.alreadyAdded,
    }),
  };
}

async function createPendingRecords(
  userId: string,
  w: Pick<typeof website.$inferSelect, 'id' | 'url'>,
  entries: TargetEntry[]
) {
  const sourceDomain = domainOf(w.url);
  const records = entries.map((entry) => ({
    id: getUuid(),
    userId,
    websiteId: w.id,
    backlinkId: entry.id,
    sourceDomain,
    sourceUrl: w.url,
    targetDomain: domainOf(entry.link),
    targetUrl: entry.link,
    operationStatus: 'pending',
  }));
  // Bound column defaults also count toward D1's 100 parameters.
  await writeBatched(chunk(records, 7), (q, part) =>
    q.insert(websiteBacklink).values(part).onConflictDoNothing()
  );
  return records.map(({ id }) => id);
}

async function addSuccessfulTargets(
  userId: string,
  w: Pick<typeof website.$inferSelect, 'id' | 'url'>,
  selection: string[] | 'all'
) {
  const urls = selection === 'all' ? undefined : [...new Set(selection)];
  if (urls && urls.length === 0)
    throw new BacklinkError('Select at least one successful target');
  // Resolve the complete set at the time of the click, including successes
  // recorded since the picker was opened.
  const candidates = successfulTargetQuery(userId, { websiteId: w.id, urls });
  const rows: (TargetEntry & { alreadyAdded: number })[] = await (urls
    ? candidates.limit(MAX_ADD_BATCH + 1)
    : candidates);
  if (urls && rows.length > MAX_ADD_BATCH)
    throw new BacklinkError(
      `Select at most ${MAX_ADD_BATCH} successful targets`
    );

  const ids = await createPendingRecords(
    userId,
    w,
    rows.filter(({ link, alreadyAdded }) => !alreadyAdded && isHttpUrl(link))
  );
  const counts = await Promise.all(
    chunk(ids, MAX_ADD_BATCH).map(
      (part) =>
        db()
          .select({ total: count() })
          .from(websiteBacklink)
          .where(
            and(
              eq(websiteBacklink.websiteId, w.id),
              sql`${websiteBacklink.id} in (select value from json_each(${JSON.stringify(part)}))`
            )
          ) as Promise<{ total: number }[]>
    )
  );
  const added = counts.reduce((sum, [row]) => sum + row.total, 0);
  return { added, skipped: (urls?.length ?? rows.length) - added };
}

/**
 * Create pending records for library entries; entries the website already
 * has a record for (same target URL) are skipped.
 */
async function addRecordsForBacklinks(
  userId: string,
  w: Pick<typeof website.$inferSelect, 'id' | 'url'>,
  backlinkIds: string[]
): Promise<{ added: number; skipped: number }> {
  const websiteId = w.id;
  const ids = [...new Set(backlinkIds)].slice(0, MAX_ADD_BATCH);

  const entries = (
    await Promise.all(
      chunk(ids, IN_CHUNK).map(
        (part) =>
          db()
            .select({ id: backlink.id, link: backlink.link })
            .from(backlink)
            .where(
              and(
                inArray(backlink.id, part),
                or(
                  eq(backlink.visibility, 'public'),
                  eq(backlink.ownerUserId, userId)
                )
              )
            ) as Promise<{ id: string; link: string }[]>
      )
    )
  ).flat();
  const existing = new Set(
    (
      await Promise.all(
        chunk(
          entries.map((e) => e.link),
          IN_CHUNK
        ).map(
          (part) =>
            db()
              .select({ targetUrl: websiteBacklink.targetUrl })
              .from(websiteBacklink)
              .where(
                and(
                  eq(websiteBacklink.websiteId, websiteId),
                  inArray(websiteBacklink.targetUrl, part)
                )
              ) as Promise<{ targetUrl: string }[]>
        )
      )
    )
      .flat()
      .map((r) => r.targetUrl)
  );
  const seen = new Set<string>();
  const fresh = entries.filter((e) => {
    if (existing.has(e.link) || seen.has(e.link)) return false;
    seen.add(e.link);
    return true;
  });
  await createPendingRecords(userId, w, fresh);
  return { added: fresh.length, skipped: ids.length - fresh.length };
}

/** 添加外链: a set, picked ids (plaza or personal) or pasted URLs. */
export async function addToWebsite(
  userId: string,
  websiteId: string,
  body: {
    scope?: LibraryScope;
    set?: SetSpec;
    ids?: string[];
    batchIds?: string[];
    successfulTargets?: string[] | 'all';
    urls?: string[];
    batchName?: unknown;
  }
) {
  const w = await requireWebsite(userId, websiteId);
  if (body.successfulTargets)
    return addSuccessfulTargets(userId, w, body.successfulTargets);
  if (body.batchIds) {
    const ids = await resolveImportBatches(userId, body.batchIds);
    return addRecordsForBacklinks(userId, w, ids);
  }
  if (body.set) {
    const ids = await resolveSet(userId, body.scope ?? 'plaza', body.set);
    return addRecordsForBacklinks(userId, w, ids);
  }
  if (body.ids) return addRecordsForBacklinks(userId, w, body.ids);
  if (body.urls) {
    const {
      ids,
      invalid,
      duplicates,
      added: libraryAdded,
    } = await importUrlsToMine(userId, body.urls, body.batchName);
    const result = await addRecordsForBacklinks(userId, w, ids);
    return {
      ...result,
      skipped: result.skipped + duplicates,
      invalid,
      ...(body.batchName !== undefined && { libraryAdded }),
    };
  }
  throw new BacklinkError('Nothing to add');
}

function recordFields(body: any) {
  const set: Partial<WebsiteBacklink> = {};
  if (body.operationStatus !== undefined) {
    if (!oneOf(body.operationStatus, OPERATION_STATUSES))
      throw new BacklinkError('Invalid operation status');
    if (body.operationStatus === 'in_progress')
      throw new BacklinkError('In-progress status requires an agent lease');
    set.operationStatus = body.operationStatus;
  }
  if (body.linkStatus !== undefined) {
    if (!oneOf(body.linkStatus, LINK_STATUSES))
      throw new BacklinkError('Invalid link status');
    set.linkStatus = body.linkStatus;
  }
  if (body.description !== undefined)
    set.description = str(body.description, 2000);
  if (body.userNotes !== undefined) set.userNotes = str(body.userNotes, 4000);
  if (body.sourceUrl !== undefined) {
    const u = normalizeUrl(str(body.sourceUrl, 2000));
    if (!u) throw new BacklinkError('Invalid source URL');
    set.sourceUrl = u;
    set.sourceDomain = domainOf(u);
  }
  if (body.targetUrl !== undefined) {
    const u = normalizeUrl(str(body.targetUrl, 2000));
    if (!u) throw new BacklinkError('Invalid target URL');
    set.targetUrl = u;
    set.targetDomain = domainOf(u);
  }
  return set;
}

/**
 * Status set by hand: a running agent lease is cut so its late result is
 * refused (409) instead of overwriting the user's choice.
 */
function manualStatusSideEffects(set: Partial<WebsiteBacklink>) {
  if (!set.operationStatus) return set;
  // The agent's reason described the old status, not the user's choice.
  set.failureReason = null;
  if (set.operationStatus !== 'in_progress') {
    set.leaseId = null;
    set.leaseExpiresAt = null;
  }
  if (
    ['submitted', 'live', 'duplicate'].includes(set.operationStatus) &&
    set.submittedAt === undefined
  )
    set.submittedAt = new Date();
  return set;
}

/** 添加记录: a manual record (never leased) or one tied to a library entry. */
export async function createRecord(userId: string, body: any) {
  const w = await requireWebsite(userId, String(body?.websiteId ?? ''));
  const set = recordFields({
    ...body,
    sourceUrl: body?.sourceUrl || w.url,
  });
  if (!set.targetUrl) throw new BacklinkError('Target URL is required');
  const backlinkId = strOrNull(body?.backlinkId, 100);
  if (backlinkId && !(await getVisibleBacklink(userId, backlinkId)))
    throw new BacklinkError('Backlink not found', 404);
  try {
    const [row]: WebsiteBacklink[] = await db()
      .insert(websiteBacklink)
      .values({
        id: getUuid(),
        userId,
        websiteId: w.id,
        backlinkId,
        sourceDomain: set.sourceDomain!,
        sourceUrl: set.sourceUrl!,
        targetDomain: set.targetDomain!,
        targetUrl: set.targetUrl,
        ...manualStatusSideEffects({
          operationStatus: set.operationStatus ?? 'pending',
          linkStatus: set.linkStatus ?? 'unknown',
          description: set.description ?? '',
          userNotes: set.userNotes ?? '',
        }),
      })
      .returning();
    return row;
  } catch (e: any) {
    if (String(e?.message ?? e).includes('UNIQUE'))
      throw new BacklinkError('This website already has a record for that URL');
    throw e;
  }
}

/** Requeue only unfinished attempts. Preserve evidence so the worker checks for duplicates. */
export async function retryRecords(userId: string, ids: string[]) {
  let updated = 0;
  for (const part of chunk([...new Set(ids)], IN_CHUNK)) {
    const rows = await db()
      .update(websiteBacklink)
      .set({
        operationStatus: 'pending',
        claimedBy: null,
        leaseId: null,
        leaseExpiresAt: null,
      })
      .where(
        and(
          eq(websiteBacklink.userId, userId),
          inArray(websiteBacklink.id, part),
          inArray(websiteBacklink.operationStatus, [
            'needs_user',
            'blocked',
            'skipped',
          ]),
          sql`exists (select 1 from ${website} where ${website.id} = ${websiteBacklink.websiteId} and ${website.userId} = ${userId} and ${website.deletedAt} is null and ${website.status} = 'enabled' and ${website.autoBacklinkEnabled} = 1)`
        )
      )
      .returning({ id: websiteBacklink.id });
    updated += rows.length;
  }
  return { updated };
}

/** A verified badge connection resolves only reciprocal-link blockers.
 * Preserve all evidence so the agent resumes drafts or verifies existing listings.
 */
export async function retryBadgeBlockedRecords(
  userId: string,
  websiteId: string
) {
  const rows = await db()
    .update(websiteBacklink)
    .set({
      operationStatus: 'pending',
      claimedBy: null,
      leaseId: null,
      leaseExpiresAt: null,
    })
    .where(
      and(
        eq(websiteBacklink.userId, userId),
        eq(websiteBacklink.websiteId, websiteId),
        eq(websiteBacklink.failureReason, 'reciprocal'),
        inArray(websiteBacklink.operationStatus, ['needs_user', 'blocked']),
        sql`exists (select 1 from ${website} where ${website.id} = ${websiteBacklink.websiteId} and ${website.userId} = ${userId} and ${website.deletedAt} is null and ${website.status} = 'enabled' and ${website.autoBacklinkEnabled} = 1)`
      )
    )
    .returning({ id: websiteBacklink.id });
  return rows.length;
}

export async function editRecord(userId: string, id: string, body: any) {
  const set = manualStatusSideEffects(recordFields(body));
  if (!Object.keys(set).length) throw new BacklinkError('Nothing to update');
  const [row]: WebsiteBacklink[] = await db()
    .update(websiteBacklink)
    .set(set)
    .where(and(eq(websiteBacklink.id, id), eq(websiteBacklink.userId, userId)))
    .returning();
  if (!row) throw new BacklinkError('Not found', 404);
  return row;
}

export async function batchEditRecords(
  userId: string,
  ids: string[],
  body: any
) {
  const set = manualStatusSideEffects(
    recordFields({
      operationStatus: body?.operationStatus,
      linkStatus: body?.linkStatus,
    })
  );
  if (!Object.keys(set).length) throw new BacklinkError('Nothing to update');
  let updated = 0;
  for (const part of chunk(ids, IN_CHUNK)) {
    const rows = await db()
      .update(websiteBacklink)
      .set(set)
      .where(
        and(
          eq(websiteBacklink.userId, userId),
          inArray(websiteBacklink.id, part)
        )
      )
      .returning({ id: websiteBacklink.id });
    updated += rows.length;
  }
  return { updated };
}

/** Records to re-check: the page holding the link, and where it should point. */
export async function linkCheckTargets(userId: string, ids: string[]) {
  const rows: { id: string; pageUrl: string; linkUrl: string }[] = [];
  for (const part of chunk(ids, IN_CHUNK)) {
    rows.push(
      ...(await db()
        .select({
          id: websiteBacklink.id,
          pageUrl: sql<string>`coalesce(nullif(${websiteBacklink.resultUrl}, ''), ${websiteBacklink.targetUrl})`,
          linkUrl: websiteBacklink.sourceUrl,
        })
        .from(websiteBacklink)
        .innerJoin(website, eq(website.id, websiteBacklink.websiteId))
        .where(
          and(
            eq(websiteBacklink.userId, userId),
            inArray(websiteBacklink.id, part),
            isNull(website.deletedAt)
          )
        ))
    );
  }
  return rows;
}

export async function setLinkStatus(
  userId: string,
  id: string,
  linkStatus: LinkStatus
) {
  await db()
    .update(websiteBacklink)
    .set({ linkStatus })
    .where(and(eq(websiteBacklink.id, id), eq(websiteBacklink.userId, userId)));
}

export async function batchDeleteRecords(userId: string, ids: string[]) {
  for (const part of chunk(ids, IN_CHUNK)) {
    await db()
      .delete(websiteBacklink)
      .where(
        and(
          eq(websiteBacklink.userId, userId),
          inArray(websiteBacklink.id, part)
        )
      );
  }
  return { deleted: ids.length };
}

export const EXPORT_COLUMNS = [
  'website',
  'source_url',
  'target_url',
  'operation_status',
  'link_status',
  'description',
  'user_notes',
  'result_url',
  'proof',
  'needs_user',
  'claimed_by',
  'attempt_count',
  'last_error',
  'submitted_at',
  'updated_at',
] as const;

export async function exportRecords(
  userId: string,
  f: Omit<RecordFilter, 'page' | 'pageSize'>
) {
  const rows: (WebsiteBacklink & { websiteName: string | null })[] = await db()
    .select({ ...getTableColumns(websiteBacklink), websiteName: website.name })
    .from(websiteBacklink)
    .leftJoin(website, eq(website.id, websiteBacklink.websiteId))
    .where(and(...conditions(userId, f)))
    .orderBy(desc(websiteBacklink.updatedAt));
  return rows.map((r) => [
    r.websiteName ?? r.websiteId,
    r.sourceUrl,
    r.targetUrl,
    r.operationStatus,
    r.linkStatus,
    r.description,
    r.userNotes,
    r.resultUrl ?? '',
    r.proof ?? '',
    r.needsUser ?? '',
    r.claimedBy ?? '',
    r.attemptCount,
    r.lastError ?? '',
    r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
    new Date(r.updatedAt).toISOString(),
  ]);
}

/**
 * Import records from CSV (the export format). `website` may be a website
 * name, id or URL; rows without one go to `fallbackWebsiteId`.
 */
export async function importRecords(
  userId: string,
  text: string,
  fallbackWebsiteId?: string
) {
  const table = parseCsv(text);
  if (table.length < 2) throw new BacklinkError('CSV needs a header row');
  const header = table[0].map((h) => h.toLowerCase().trim());
  const col = (name: string) => header.indexOf(name);
  if (col('target_url') < 0)
    throw new BacklinkError('CSV needs a target_url column');

  const sites = await websiteOptions(userId);
  const findSite = (v: string) =>
    sites.find((s) => s.id === v || s.name === v || s.url === normalizeUrl(v));

  let created = 0;
  let skipped = 0;
  let invalid = 0;
  const targets = new Set<string>();
  for (const cells of table.slice(1, 5001)) {
    const get = (name: string) =>
      col(name) >= 0 ? cells[col(name)] : undefined;
    const site =
      findSite(get('website') ?? '') ??
      (fallbackWebsiteId
        ? sites.find((s) => s.id === fallbackWebsiteId)
        : undefined);
    if (!site) {
      invalid++;
      continue;
    }
    try {
      const record = await createRecord(userId, {
        websiteId: site.id,
        sourceUrl: get('source_url') || site.url,
        targetUrl: get('target_url'),
        operationStatus: get('operation_status') || 'pending',
        linkStatus: get('link_status') || 'unknown',
        description: get('description') ?? '',
        userNotes: get('user_notes') ?? '',
      });
      targets.add(record.targetUrl);
      created++;
    } catch (e) {
      if (e instanceof BacklinkError && e.message.includes('already')) {
        const target = normalizeUrl(str(get('target_url'), 2000));
        if (target) targets.add(target);
        skipped++;
      } else invalid++;
    }
  }
  for (const urls of chunk([...targets], MAX_ADD_BATCH))
    await importToMine(userId, { urls });
  return { created, skipped, invalid };
}

/** Dashboard tiles: websites, records, in progress, done. */
export async function dashboardStats(userId: string) {
  const rows: { status: string; n: number }[] = await db()
    .select({ status: websiteBacklink.operationStatus, n: count() })
    .from(websiteBacklink)
    .where(and(eq(websiteBacklink.userId, userId), websiteNotDeleted))
    .groupBy(websiteBacklink.operationStatus);
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<
    string,
    number
  >;
  const [{ websites }] = await db()
    .select({ websites: count() })
    .from(website)
    .where(and(eq(website.userId, userId), isNull(website.deletedAt)));
  return {
    websites,
    records: rows.reduce((s, r) => s + r.n, 0),
    inProgress: by.in_progress ?? 0,
    needsUser: by.needs_user ?? 0,
    done: (by.submitted ?? 0) + (by.live ?? 0) + (by.duplicate ?? 0),
  };
}
