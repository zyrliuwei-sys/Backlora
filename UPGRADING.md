# Upgrading an existing project

Read this when a project built from this template pulls newer template code.
Entries are newest first. Apply **every entry dated after the template version
the project last pulled**, oldest of those first.

## 2026-11-29 — Add all current successful backlink URLs in one click

The project's Successful URLs picker lists the same eligible URLs as the
Successful submissions card. It refreshes the total, marks URLs already in
the project, and shows how many are missing. Sync all reads the current
eligible set and inserts missing URLs across all pages. The 3,000-link limit
still applies to explicit selections. No migration is required.

## 2026-11-29 — Create a new batch for each named import

Named imports create a separate batch using the submitted name. If the same
owner already has that name, the server returns HTTP 409 and the import form
keeps the input. Deleting the old batch frees the name for reuse. This applies
to imports from My Library and website projects. No migration is required.

## 2026-11-28 — Let an external URL belong to several library batches

Apply `drizzle/0008_backlink_batch_memberships.sql` before deploying. The
migration copies existing batch memberships into a new table. The previous
Worker's writes continue to sync during deployment. Each URL retains one
library entry, and importing into an existing batch name appends missing
members. Deleting a batch preserves entries still used by other batches and
all website submission history. Existing same-name batches remain available
until their contents are reconciled.

## 2026-11-28 — Retry temporary backlink blockers once after the first pass

When the unfiltered free website queue has finished its first pass, the next
claim can retry a first attempt marked `site_down` or `queue_full` after 24
hours. The claim identifies an automatic retry with `queue.automatic_retry`.
It carries the original evidence, so the agent can look for any prior receipt
or draft. Manual requeue remains available. The records list previews the
reported blocker and puts its evidence and next step at the top of Details.
No database migration is required.

## 2026-11-28 — Split failed and skipped website tasks

The project list shows blocked attempts and deliberate skips separately.
Existing callers can still use the combined `counts.failed`. A URL that
repeatedly becomes unavailable ranks lower even with an older receipt, and
a newer confirmed submission restores its priority. Agent commands preserve
the target tab while checking Gmail. No database migration is required.

## 2026-11-28 — Reuse the saved Backlora API credential

Copied commands instruct agents to load the key once and reuse the same
credential for preflight, claiming, queries, and reports. Local Codex
automations can call `scripts/backlora-agent-request.py <automation-id> GET
<path>` with Python 3.11 or newer. POST reads a JSON object from standard
input. The client reads the configured origin and key directly from the saved
automation, and refuses redirects. No database migration is required.

## 2026-11-27 — Claim free backlink URLs with submission evidence first

Website tasks first use eligible URLs that were accepted or verified live for
another project owned by the same user. Enabled personal entries with that
history may supplement an assigned queue before it looks at unverified URLs.
URLs with recent technical blockers on multiple projects stay eligible but rank
lower. Empty queue responses show the number of pending entries excluded for
cost. No database migration is required.

## 2026-11-27 — Check the selected Gmail session directly

The generated agent command checks the project mailbox through its
account-specific Gmail URL before opening the Google account menu. It
reports a browser check timeout separately from an unavailable account
and continues after reporting an individual account blocker. Previously
copied commands need the latest login instructions. No database migration
is required.

## 2026-11-27 — Select the configured Google account when signing in

Backlora commands check the browser's signed-in Google accounts for the exact
project address, then follow the target site's redirect or account chooser.
Existing target sessions have their own account check. The agent uses a
target's account switch when available and reports the exact step that
blocks login. Previously copied commands need the updated login instructions
before their next run. No database migration is required.

## 2026-11-25 — Reuse successful backlink targets on another website

My Library shows a right-hand list of unique successful submission URLs and
their count, refreshed from the owner's history. The Add Backlinks picker
opens on these URLs when setting up a new website. It uses the original
submission URL, sorts public successes first, and excludes targets already
tracked by the destination. Both views exclude known paid, disabled and
rejected targets. Adding a target creates a pending task for the destination.
No migration is required.

## 2026-11-25 — Manage backlink batches and view successful submissions

My Library can remove selected URLs or every URL in a named or unbatched
group. Removal only deletes the library memberships. Website tasks and
submission histories remain available. The Successful submissions tab shows
existing and future submitted and public website records. No migration is required.

## 2026-11-22 — Keep website backlink queues moving

Website commands that exclude known paid targets prefer recommended pending
entries and then other eligible entries from the same queue. Older commands
that send `recommended` get the same behavior. Once the website queue is
exhausted, Backlora can claim a new recommended target from the owner's enabled
personal library for the same website and category. Existing targets are never
recreated. The start API includes queue diagnostics when no task is available.
No migration or replacement of existing website commands is required.

## 2026-11-22 — Simplify website project forms

The product section groups the website fields, contact settings, and media.
The Agent submission switch sits in its card header. Internal notes, public
mailbox capability, and the generic metadata editor have been removed from
the form. Existing values still round-trip through the website API. Company
founding year remains editable in Location, and automated badge installation
remains available. No migration is required.

Product media uses a compact icon row and two screenshot previews. Uploads
remain available next to each asset. Edit link opens the URL editor, which
also allows removing the image before saving the website.

## 2026-11-20 — Remove the sign-up password control from website forms

Authorized agent tasks can still use previously saved sign-up passwords. Use
the website update API fields `registrationPassword` and
`clearRegistrationPassword` to manage those credentials.

## 2026-11-18 — Share named imports between websites and My Library

The website's Add Backlinks dialog and new-project wizard default to the
personal batch picker. Their URL import tab uses the same named batch form and
deduplication as My Library, then adds the valid URLs to the selected website.
Already saved URLs are reused. No schema change is required.

## 2026-11-18 — Deduplicate imported backlink URLs

Apply the unique backlink URL indexes before deploying. The migration adds
indexes and preserves all rows. If the same URL already occurs twice for an
owner or in the shared catalog, review those records before migrating.

Imports compare normalized URLs to the importing user's library, including
when a shared catalog entry and a private entry have the same URL. An earlier
unbatched entry can still join a named batch without creating another entry.

## 2026-11-18 — Select entire backlink batches

The website's personal-library picker now selects entire batches, including
the unbatched group. Only enabled links are added, and URLs already tracked
by the website are skipped. Reimporting a named list groups any matching
unbatched URLs. Use the same name and original URLs to fill an empty batch
created by an older import. No schema change is required.

## 2026-11-18 — Personal backlink library and import batches

Apply the additive backlink import batch migration before deploying. Named URL
imports are listed with their current link count. Older entries have no saved
batch name and appear under Unbatched links. Removing a library entry leaves
existing website records intact. Website URL and tracking CSV imports also
save their target URLs in the importing user's library.

The dashboard now opens the personal library when adding backlinks to a
website. Backlink Plaza, Quick Open and Backlink Logs have been removed
from the dashboard. The old plaza page redirects to My Library.

## 2026-11-18 — Preflight company eligibility and recover the right failure

Prompts now distinguish missing company facts, official partner reciprocal links,
full free queues and explicit target-site database/RLS errors. Full free queues
use `queue_full`, not `paid`; target database failures use `site_down`. Previously
submitted/published results stay intact and are never bulk requeued.

An optional company founding year is stored as metadata key
`company_founded_year` and exposed as `product.company.founded_year`; headquarters
come from the existing location fields. Unknown company facts stay blank and are
not inferred from product launch dates. No schema migration is required.

Deploy the updated UI/API and refresh saved jobs with
`upgradeSubmissionRecoveryPrompt` to include the current preflight rules. Real
company facts must be supplied by the owner; code cannot repair a third-party
RLS policy or create free launch slots.

## 2026-11-18 — Stop signing out to match a public product email

The shared Gmail now takes precedence over stale website login overrides.
Public contact emails remain project-specific. Each task includes an
`account_policy` with `allow_logout=false`, the current authorized login/inbox,
and a review flag for missing or different historical identities. Historical
task snapshots stay intact; published results must not be resubmitted.

Generated prompts put the explicit shared Gmail rule first and cover Google,
WordPress.com and Gravatar. `upgradeSubmissionIdentityPrompt` replaces the
conflicting login paragraphs in saved jobs while preserving keys, limits and
other instructions. Deploy the server update and refresh saved jobs; changing
only the website defaults cannot update previously copied prompts. No schema
change is required for this fix.

## 2026-11-18 — Shared default submission account

This installation uses `wldesign1983@gmail.com` for registration, Google login
and verification mail by default. `src/config/submission-account.ts` contains the
shared account and its Gmail URL. New-project forms inherit these defaults while
leaving the public contact email empty for each project to fill separately.
Existing profiles without explicit login/inbox settings inherit the same account
at read/claim time; their public contact email is never changed. Existing task
identity snapshots remain untouched. Update copied agent jobs after deployment.
No additional schema changes are needed for this default policy.

## 2026-11-18 — Separate public contact, login identity and verification inbox

Website `email` remains the public contact. New `registrationEmail`,
`registrationEmailCapability` and `verificationInboxEmail` fields configure
the external login and the mailbox receiving codes. Set a personal Gmail as
the login/inbox to reuse that account's signed-in browser session while keeping
support@... as the public contact. Profiles without a login override now use
the shared default described above. The mailbox URL only chooses where to
read mail; it does not authorize another login account.

- **Schema:** port the three new `website` columns from `schema.sqlite.ts`.
  Development uses `pnpm db:push`; production requires a generated, reviewed
  migration before deployment. No production records are rewritten automatically.
- **API:** product `contact_email` is public contact; `registration_email` is
  the login identity; `verification_inbox_email` is the receiving account.
  Task `email` remains a compatibility alias for its `submission_email`.
  `email_capability` describes that login, not the public support mailbox.
- **Existing tasks:** saved submission identities are retained. Previously
  attempted records without a mailbox snapshot return
  `submission_identity_review_required=true` and no login identity. Check the
  existing account/draft before resuming instead of registering again.
- **Agents:** regenerate copied/scheduled prompts after deployment. The shared
  API contract includes the identity rules even for manually edited prompts.
  Google login reuses only the configured account and needs no sign-up password;
  public contact fields use `contact_email`.

## 2026-11-17 — Snapshot submission mailbox identity

Website profiles now record mailbox capability (`unknown`, `receive_only`, or
`send_capable`). Each leased backlink task snapshots the product email as
`submission_email`, so changing a website profile cannot silently switch an
existing task to another account. Agents must use that snapshot and report
`email_send` when a receive-only mailbox is asked to send or reply.

### Action required

- [ ] **Schema**: add `website.email_capability` and
      `website_backlink.submission_email`; run `pnpm db:push` in development,
      or generate/review/apply a migration for production.
- [ ] **Prompts**: regenerate saved agent prompts so they use the task mailbox
      snapshot and search Gmail spam when forwarded verification mail is not in
      the inbox.

## 2026-11-13 — Include badge capture in every new agent setup

The new-project wizard and existing-project dialog share the final instruction
composer. It always appends the current badge procedure through the API contract,
including when the editable primary prompt is replaced with an older template.
The standalone `/skill/codex.md` endpoint now includes the same procedure.
Newly copied jobs include it automatically; saved jobs are still independent
copies. Run `pnpm test:agent-instructions` and `pnpm test:badge-copy` before
publishing changes to these entry points. `cf:deploy` runs both suites before
building or publishing, including the GitHub deployment workflow. No schema or
site-side changes.

## 2026-11-12 — Acquire official badge HTML without clipboard permission

Deploy Backlora's public `agent/badge-embed.mjs` helper and updated prompt
generator. Update existing copied schedules too: their prompts do not refresh
automatically. Never read the system clipboard to retrieve copied badge code.
The helper captures only a selected official Copy button's outgoing text and
restores the page method afterward; no browser permission is granted. Actual
browser handoffs remain hard stops. Run `pnpm test:badge-copy` to verify capture,
cleanup, timeouts and refusal of submission buttons. No schema migration or
site-side deployment is needed.

## 2026-11-05 — Task claiming at scale and new-project setup

Deploy Backlora to replace the per-candidate paid-history scan with a single
user-scoped exclusion set. The old query could exceed D1's CPU limit and make
`/start` time out or return 500 on a large queue. Paid exclusions and lease
authorization are unchanged. No schema migration is required.

The new-website wizard now includes the badge-connection control before the
generated agent instructions. Adding a website still requires its site-side
integration, a dedicated credential, a permitted destination, mailbox access,
and an activated runner; creating a profile does not provision these resources.

## 2026-11-05 — Resume badge-blocked tasks after connection

Successful badge connection now returns `requeued_tasks` and resumes only the
owned, enabled website's `needs_user`/`blocked` records whose failure reason is
`reciprocal`. Evidence, review URLs and previous blocker notes are retained.
Other failure reasons, active leases and completed records are not reset.
Deploy the Backlora update before connecting projects. No schema migration is
required. Previously connected projects may reconnect once to recover old tasks.

Agent prompts now specify a named HTTP User-Agent for CLI requests. Recopy the
generated prompt into existing jobs; the production edge rejects Python urllib's
default User-Agent with 403 / 1010 before API-key validation. No key rotation is
needed for that response.

## How to upgrade (every time)

1. **Find the baseline.** The last template commit the project took. Check
   `git log` for a `Template-sync:` trailer. If there isn't one, use the date of
   the last template pull.
2. **Bring the code over.** Merge or cherry-pick the template changes. When a
   file conflicts, keep the project's own changes, but re-apply the template's
   fixes inside it. Never keep the project's old copy of one service while
   taking the template's new copy of a service that depends on it, or the build
   breaks. Pairs that must move together are listed in each entry.
3. **Port the schema by hand.** `src/config/db/schema.ts` is the project's
   gitignored working copy, so pulling does not update it. Diff the template's
   `schema.<dialect>.ts` against the previous version and copy the new
   columns and tables into `schema.ts`.
4. **Apply the schema.**
   - Dev: `pnpm db:push`.
   - Production: `pnpm db:generate`, review the SQL, then `pnpm db:migrate`.
   - Cloudflare D1: re-run `/deploy-cloudflare`. Its Phase 4 generates and
     applies migrations.
5. **Register new permissions.** Run `pnpm admin:token sync-permissions`. It
   adds missing `admin.*` permission rows and never changes role assignments.
   Re-running `/deploy-cloudflare` does **not** do this, because it skips RBAC
   once roles exist. For remote D1, run the command against the local D1 copy
   and apply the `INSERT OR IGNORE` dump, the same way Phase 4.5 of that skill
   does. `super_admin` holds `*` and works without this step. You only need the
   new rows to grant new permissions to other roles.
6. **Install and verify.** Run `pnpm install`, `pnpm build`, and the
   `pnpm test:*` scripts. On Workers, also run `pnpm cf:build`.
7. **Record the sync.** End the upgrade commit with
   `Template-sync: <template sha>`.
8. **Hand over what code can't do.** Some items need the project owner:
   deployment env vars, running migrations on production, re-entering
   secrets. List every such unchecked item to the user when the upgrade is
   done, with the exact value to set (e.g. `PLAUSIBLE_SCRIPT_HOSTS=stats.example.com`,
   taken from the project's own settings), not just a link to this file.

When you change the template itself, add an entry here for anything an
existing project must act on. That covers schema, env vars, renamed or removed
exports, permission codes, and behavior that changes for end users.

---

## 2026-11-04: Distinguish product signup from site badge access

- Generated prompts now explicitly forbid reusing external-directory registration
  credentials to obtain administrator access on the owned site. Signup, forwarded
  email and verification codes do not grant administrative permissions.
- Official reciprocal requirements are checked against their source; a different
  link domain alone does not require a new authorization. Recopy old prompts.
- PosterSize must receive the badge endpoint/footer upgrade and a dedicated
  connection before the bridge can be used. An install page URL alone is not
  a configured credential. No schema migration is required.

## 2026-11-03: Dedicated badge automation connection

- Websites can connect a dedicated add/update-only badge credential in their edit
  page. API agents install through their active task lease and verify anonymous
  public HTML; they no longer need an administrator browser login for connected sites.
- Activation requires the site endpoint and its `FOOTER_BADGE_AUTOMATION_TOKEN_HASH`,
  plus Backlora `CONFIG_ENCRYPTION_KEY` and `BACKLINK_BADGE_ALLOWED_HOSTS`.
  Follow [the activation guide](docs/badge-automation.md). Existing browser workflows
  continue until connected. No schema migration is needed.
- Connections are encrypted, owner-scoped and excluded from general admin/custom
  settings. Changing a website origin requires reconnecting. General config saves
  now use atomic upserts, including concurrent first-time writes on D1.
- Recopy generated automation prompts into existing scheduled runs after deployment.

## 2026-11-03: Backlink task reliability

- Concurrent starts with one worker now share a single active lease, including
  on-demand library tasks. Finish or park that task before requesting another
  website with the same worker. Disabled websites cannot resume work.
- Expired/missing leases cannot submit results or renew; querying an expired
  task marks it for review. An idempotent result retry must contain the same
  evidence, not just the same status. Result and library evidence commit
  atomically on D1.
- Manual records cannot manufacture `in_progress` without a lease or reference
  another user's private opportunity. Run `pnpm test:backlinks:d1` for the
  isolated local D1 concurrency and rollback suite.

- Recopy generated automation prompts: new runs default to recommended entries,
  exclude known paid targets (`include_paid=false`), preflight admin/mail access,
  renew leases every three minutes and check old evidence before any retry.
  Badge installation is explicitly covered by the run's authorization. Agents
  must attempt the install/save/public-HTML/target-verification flow, report the
  concrete blocker and request only the minimum necessary user action. A badge
  requirement alone is not a `reciprocal` failure or a request for new approval.
- `all_eligible` also excludes known paid targets by default. Set `include_paid=true`
  only to inspect paid opportunities; this is not payment authorization.
  A user's prior `paid` result also filters that target across their websites,
  including public entries, without modifying the shared catalog or other users.
- A blocked result or CAPTCHA no longer disables the target for other websites.
  Previously disabled personal-library entries remain disabled until reviewed.
- Failed result reports now require an explicit `reason`. Update external clients.
  New reasons `lease_expired` and `result_unknown` need read-only outcome checks.
- The records list has a guarded **Requeue unfinished** action. It preserves prior
  evidence and cannot reset submitted/live/duplicate/running records. Resolve the
  blocker and select records explicitly; no production records are bulk reset.
- No schema migration or new credentials are required. Existing scheduled prompts
  are copies and must be regenerated to pick up the new browser workflow.

---

## 2026-10-17: Guest posts (off by default)

Outside authors can submit paid articles: they write at
`/settings/guest-posts` and pay to submit, an admin reviews at
`/admin/guest-posts`, and an approved article is published to the blog with
a Sponsored label and `rel="sponsored nofollow"` links. Rejecting refunds the
author in full; a refund from the Payments page has the same effect.
`/guest-post` explains it publicly. It stays off until an admin turns on
Settings → Users → Guest Posts → Accept guest posts.

A paid submission or a free resubmission sends a bot message through the
admin Notify settings (on by default; switch Notify → Guest posts off
to stop it). No emails are sent: authors follow the review result at
`/settings/guest-posts`. Admins can also take a published post down and
later republish it or send it back for changes.

### Action required

- [ ] **Schema**: one new table, `guest_post`, and one new nullable column,
      `order.reference` (what an order buys beyond its product, e.g.
      `guest_post:<id>`). Port both into `schema.ts` from the template for
      your dialect and apply them (steps 3–4).
- [ ] **Permissions**: run step 5 to register `admin.guest-posts.read`,
      `admin.guest-posts.review` and `admin.guest-posts.reject`. New seeds give
      read/review to `admin` and `editor`; reject refunds money, so only
      `super_admin` (`*`) has it until you grant it explicitly. Existing roles
      need them granted by hand.
- [ ] **Pricing**: `src/config/pricing.ts` gains two guest post packages
      (`kind: 'guest_post'`). Adjust their prices or remove them. If you use
      Creem, map them in `creem_product_ids_mapping`.
- [ ] **Merge pairs**: `modules/payment/service.ts` now calls
      `modules/guest-posts/service.ts`; take both together. The generic
      checkout's price logic moved to `src/server/payment/charge.ts`.
- [ ] **Blog**: `/blog/<slug>` now serves only `article` and `guest` posts.
      A published `page` or `log` post is no longer reachable there.
- [ ] **Bot notifications**: payment, ticket and guest post messages now start
      with the site name (`【<App Name>】Stripe 收款成功`) instead of a
      `产品：/Product:` line. Webhook `data.app_name` is unchanged; update any
      automation that matched the old message text.
- [ ] **Customized posts admin**: `/api/admin/posts` hides and refuses
      `guest` posts; keep that check if you merge it by hand.
- [ ] **Custom checkout callers**: `/api/payment/checkout` (and the guest
      post checkout) now take an optional `locale` and send the buyer back to
      that locale's success/cancel page. Pass `getLocale()` if you call them
      from your own UI; without it the buyer lands on the default locale.

---

## 2026-10-17: Users settings tab; user-center pages can be switched off

Admin Settings has a new **Users** tab after General. Signup credits, default
role and a new **User Features** group moved there, as did the Guest Posts
settings (the Guest Posts tab is gone). User Features switches the optional
user-center pages, defined in `src/config/user-features.ts`. A page that is
off disappears from the sidebar and the overview, and opening it sends the
user to the overview:

- **Credits** (`credits_enabled`), **Billing** (`billing_enabled`) and
  **Payments** (`payments_enabled`), on by default. Their read-only APIs keep
  working (the balance is shown elsewhere too). With Billing off, users
  can't cancel a subscription themselves.
- **API keys** (`apikeys_enabled`), **off** by default. `/api/apikeys` also
  refuses to list, create or delete keys while it is off. Existing keys stay
  in the database.
- **Support tickets** (`tickets_enabled`), on by default. While off, the
  floating support button disappears too and the user `/api/tickets` routes
  refuse. Admins still see existing tickets.

### Action required

- [ ] **Projects whose users use API keys**: turn the API keys switch on, or
      users lose the page after the upgrade.
- [ ] **Your own routes that call `validate()` from
      `@/modules/apikeys/service`**: it doesn't check the switch. If keys
      should stop working while it is off, add
      `if (!(await userFeatureEnabled('apikeys_enabled')))` from
      `@/server/user-features` to that route.

No schema or permission changes.

---

## 2026-10-17: Per-project session cookies in dev

Browsers share cookies across ports, so several projects running `pnpm dev`
on `localhost` overwrote each other's `better-auth.*` session cookie, and a
reload in one project signed you out of all of them. In dev the cookie prefix
now comes from `AUTH_COOKIE_PREFIX`, or else a slug of `VITE_APP_NAME` (e.g.
`My App` → `my-app.session_token`). Production keeps `better-auth` unless
`AUTH_COOKIE_PREFIX` is set, so deployed users stay signed in.

### Action required

- [ ] **Code that reads `better-auth.session_token` directly**: build the name
      from `getAuthCookiePrefix()` (`@/core/auth`) instead, as
      `src/routes/api/auth/token.ts` does. Otherwise it breaks in dev.
- [ ] **Several local projects with the same `VITE_APP_NAME`**: give each a
      different `AUTH_COOKIE_PREFIX` in `.env.development`.

Local dev sessions sign out once after the upgrade. No schema, permission or
production changes.

---

## 2026-10-17: ShipAny attribution markers

- Every response now carries `X-Powered-By: ShipAny`, and every page has
  `<meta name="generator" content="ShipAny">`. Both identify the stack, much
  like WordPress's generator tag.
- The footer's "Built with ShipAny" badge inherits the surrounding text
  color, and `SiteFooter` takes `builtWith="pill" | "text"`.
- `LICENSE` clarifies that the "Built with ShipAny" link is optional: keep,
  restyle, move or remove it. Only copyright notices in the source code must
  stay.

### Action required

- [ ] **Customized `src/server.ts` / `__root.tsx` / `site-footer.tsx`**:
      merge the template changes (`withPoweredBy` in the server entry, the
      generator meta, the `builtWith` prop).

---

## 2026-10-17: Appearance settings (off by default)

Admin Settings → General → Appearance gets a master switch, **Enable
appearance settings** (`appearance_enabled`). It is **off by default**, and
while off the site renders exactly from code: the `:root`/`.dark` palette in
`globals.css`, the fonts there, `DEFAULT_APPEARANCE` for the sidebar, light/dark
per visitor, and `<Toaster richColors>`. No `data-theme` attribute or inline
style is put on `<html>`.

Turned on, the admin picks:

- **Light / dark** (`app_color_mode`): the default for visitors who haven't
  picked one. With "Let users pick their own theme color" off, Light or Dark
  is forced on everyone and the toggles are hidden.
- **Site theme** (Classic, Forest, Ocean, Violet, Sunset, Rose, Slate): this
  replaces the code palette (Classic is a layered neutral, not your
  `:root`). The colored themes paint the dashboard sidebar and tint the main
  area.
- **Font** (Inter, System, Rounded, Serif). Self-hosted, OFL-licensed.
- **Font size** (Small, Medium, Large): scales rem, like browser zoom.
- **Sidebar style** (Inset, Floating, Classic = shadcn `variant`) and
  **collapse** (hide completely, or collapse to icons = shadcn `collapsible`).
- **Let users pick their own theme color** (`user_theme_enabled`): adds a
  theme color picker to the user menu (cookie `app_theme`). Users can change
  nothing else.

Appearance fields save on click. Presets live in `src/config/appearance.ts`.

### Action required

- [ ] **Install**: `pnpm install` (adds `@fontsource-variable/nunito` and
      `@fontsource-variable/source-serif-4`).
- [ ] **`src/styles/globals.css`**: the template only _adds_ a "Color themes"
      block and a toast block; `:root`/`.dark` are unchanged. Keep your
      palette and copy those two blocks in.
- [ ] **Dashboard sidebar header** (always on, not behind the switch): the
      brand row is now as tall as the content header, so it lines up with the
      sidebar toggle. It also shows the `VITE_APP_LOGO` image (default
      `/logo.svg`) when that URL loads. Check that your logo looks right
      there. The template's `.env.example` used to point at a missing
      `/logo.png`; fix it in your env files if you copied that.
- [ ] **`<html data-theme>`**: if your project (or a library such as
      daisyUI) already uses `data-theme` on `<html>`, keep the switch off or
      rename one of them.
- [ ] **Customized `__root.tsx`**: keep the template's `ThemeProvider`
      `defaultTheme`/`forcedTheme` and `Toaster richColors` expressions. If you
      had hard-coded `defaultTheme="dark"`, set `DEFAULT_COLOR_MODE = 'dark'`
      in `src/config/appearance.ts` instead.
- [ ] **Customized `app-sidebar.tsx` / `app-layout.tsx` / `user-menu.tsx`**:
      merge the new props (`variant`, `collapsible`, `logo`), and keep sidebar
      text on `sidebar-foreground` tokens so it stays readable on a colored
      sidebar.

No schema, env or permission changes.

---

## 2026-10-12: Activity timeline, product events, admin password reset

### Action required

- [ ] **Schema**: one new table, `user_event` (product events). Port it into
      `schema.ts` from the template for your dialect and apply it (steps 3–4).
      Nothing existing changes.
- [ ] **Permissions**: run step 5 to register `admin.passwords.reset`.
- [ ] **Self-hosted Plausible** (only if admin Settings → Analytics → Plausible
      script URL is a full URL on a host other than `plausible.io`): set the
      server env var `PLAUSIBLE_SCRIPT_HOSTS` to that host, e.g.
      `PLAUSIBLE_SCRIPT_HOSTS=stats.example.com`. On Workers put it in
      wrangler `vars`; on Docker/Node in the container or server env. A
      restart or redeploy is enough. Until it is set, the script does not load
      and saving that URL is refused. This replaces the build-time
      `VITE_PLAUSIBLE_SCRIPT_HOSTS` from 2026-10-11, which still works.
      Same-site proxy paths like `/js/script.js` need nothing.

### New, no action needed

- **Settings save** only validates fields that changed, so a stored
  Plausible URL that no longer passes no longer blocks saving the rest of
  the tab (e.g. the Google Analytics ID). The save error names the host to
  add.

- **Product events**: register kinds in `src/config/events.ts`. Record them
  with `recordEvent()` (`@/modules/events/service`) on the server, or with
  `track()` (`@/lib/track`) from the browser for kinds marked
  `client: true`. Browser reports go through `POST /api/events`, which is
  signed-in only, same-origin only, rate-limited, and capped to a small flat
  detail. `PricingTable` reports `plan_selected`. See AGENTS.md → "Product
  events".
- **Custom timeline sources**: `src/server/admin/timeline-sources.ts` plugs
  rows from the project's own tables into the timeline.
- User detail page: an "Activity" timeline (`users_timeline`,
  `GET /api/admin/users/timeline?userId=`, `users.read`). Built-in events
  come from existing tables, so existing history shows up right away: sign-up,
  orders created, paid, closed and refunded, subscriptions, credit grants and
  charges, AI tasks and tickets. It shows oldest first by default, with a
  toggle. Each row opens its record. The subscriptions and credits admin pages
  now accept `?search=`.
- Admin users list: "Set password" in the row menu
  (`users_set_password`, `POST /api/admin/users/password`). It needs the
  dedicated `admin.passwords.reset` code, which sits outside `admin.users.*`
  so the `admin` role does not pick it up; only `super_admin` has it unless you
  grant it (run step 5 to register the row). It signs the user out everywhere,
  adds an email/password login for OAuth-only users, refuses agent API keys,
  and refuses users whose roles exceed the caller's permissions. The row menu
  is also wider so labels no longer wrap.

---

## 2026-10-11: Atomic writes on D1, payment hardening, Agent API

### Action required

- [ ] **Schema** (additive only, nothing is dropped). Port these into
      `schema.ts`, then apply them (steps 3–4):
  - `user.type`: text, not null, default `'user'`. Agent accounts use `'api'`.
  - `apikey.type`: text, not null, default `'user'`. Agent keys use `'admin'`.
  - `apikey.expires_at`: nullable timestamp_ms. Null means the key never expires.
  - `order.refund_amount`, `order.refunded_at`, `order.refund_result`.
  - The new table `admin_execution`.
  - The `utm_*`, `referrer` and `country` columns on `user`, if the project
    predates them.
- [ ] **Alipay / WeChat Pay**: every product sold through them needs
      `cnyPriceInCents` in `src/config/pricing.ts`. Without it those providers
      now refuse the product. Previously a USD price was silently charged as CNY.
- [ ] **Dependencies**: run `pnpm install`. better-auth is now `^1.7.7`, and
      `seroval`/`seroval-plugins` are pinned to `1.6.8` through pnpm overrides.
- [ ] **Permissions**: run step 5. New codes include `admin.payments.refund`
      and the analytics and agent operations.
- [ ] **Self-hosted Plausible**: superseded by the 2026-10-12 entry (runtime
      `PLAUSIBLE_SCRIPT_HOSTS`, no rebuild). Old text kept for reference: if
      `plausible_src` is a full URL on a host
      other than `plausible.io` (e.g. `https://stats.example.com/js/script.js`),
      add that host to `VITE_PLAUSIBLE_SCRIPT_HOSTS` (comma-separated, exact
      hostnames) and **rebuild**. It is a `VITE_` var, so it is baked into the
      client bundle: put it in `.env.production` or the build environment.
      Setting it only at runtime (or only in wrangler `vars`) does not work.
      Without it the script silently stops loading; the stored setting is kept
      and works again once the host is listed. Also switch any `http://` URL to
      `https://`. Same-site proxy paths such as `/js/script.js` keep working
      with no change.
- [ ] **Initial role**: if `initial_role_name` in admin settings points at a
      role that grants admin access, point it at a non-admin role. Otherwise new
      signups get no role (see "Behavior changes").
- [ ] **Optional data repair (D1 deployments only).** Before this change, a
      write that failed halfway on D1 could leave an order marked paid with no
      credits. Find such orders:
  ```sql
  SELECT o.order_no, o.user_id, o.credits_amount FROM "order" o
  WHERE o.status = 'paid' AND o.credits_amount > 0
    AND NOT EXISTS (SELECT 1 FROM credit c
      WHERE c.order_no = o.order_no AND c.transaction_type = 'grant');
  ```
  Grant the missing credits from the admin console after checking each one.

### Breaking code changes (only if the project calls these directly)

- `deductForRefund(...)` was replaced by `planDeductForRefund(...)`, which
  returns `{ deducted, steps }`. Run the steps with `atomic()`.
- `consume(...)` no longer accepts `tx`. To charge credits together with your
  own writes, use `planConsume(...)` and put its `steps(q)` into the same
  `atomic()` call. `src/modules/ai-tasks/service.ts` shows how.
- `enforceMinIntervalRateLimit` no longer reads cookies. Passing `extraKey`
  now keys the limit to that value, the user id, **instead of** the IP.
- **Move these together:** `src/core/db/atomic.ts`,
  `src/modules/credits/service.ts`, `src/modules/payment/service.ts` and
  `src/modules/ai-tasks/service.ts`.

### Behavior changes users may notice

- **OAuth linking**: signing in with Google or GitHub no longer attaches to an
  existing password account whose email was never verified. This closes the
  pre-registration account takeover.
- **Endpoint secrets**: changing `openai_base_url`, `anthropic_base_url` or
  `r2_endpoint`, `telegram_api_base` or `notify_webhook_url` in settings now
  requires re-entering the matching secret.
- **Uploads**: at most 10 files and 20 MB per request, 10 MB per file. Only
  jpg/png/webp/gif/avif/heic are accepted. SVG is refused because it can carry
  script, and the stored extension comes from the MIME type, never the filename.
- **Rate limits**: requests are now limited per IP, and per user once signed in.
- **Initial role**: a role that grants admin access (`*`, `admin.*`) can't be
  set as `initial_role_name`, and signup also re-checks it. If an existing
  project already points `initial_role_name` at such a role, new users now get
  no role at all (an error is logged). Point it at a non-admin role.
- **Payment test amount**: `<provider>_test_amount` now applies only to users
  with `admin.access`. Everyone else pays the catalog price.
- **Credits**: `consume` rejects amounts that aren't positive integers, and
  fails with "insufficient credits" instead of under-deducting when the
  balance runs out mid-way.
- **Refunds**: refunding requires `admin.payments.refund`. Only `super_admin`
  holds it by default; the `admin` role no longer picks it up through
  `admin.payments.*`.
- **Admin order edit**: the status can only go from an unpaid order
  (`created`/`pending`) to `failed`. Paid, refunding and refunded states change
  only through checkout and refunds. Before this, moving a paid order back to
  pending let the next payment notification grant its credits again.
- **Checkout settlement** additionally requires `paid_at` to be empty and no
  existing grant for the order. New grants use `transaction_no =
grant_<orderNo>`, so the unique index allows one grant per order. Older
  rows keep their numeric transaction numbers.
- **Alipay / WeChat**: notifications are checked against the configured
  `app_id` / `mchid` and the order amount. Mismatches are rejected.
- **Embed IDs are validated**: `google_analytics_id`, `adsense_code`,
  `crisp_website_id`, `tawk_property_id`, `tawk_widget_id` must match their
  provider's format (see `src/lib/embed-ids.ts`), and `plausible_src` must be
  a same-site path or an https URL on `plausible.io` or on a host listed in
  the deployment env `PLAUSIBLE_SCRIPT_HOSTS` (since 2026-10-12; previously
  the build-time `VITE_PLAUSIBLE_SCRIPT_HOSTS`). Bad values are refused on save. Values already stored in the
  database that don't match are no longer rendered, so check these settings
  after upgrading.
- **Checkout return page**: after a successful payment the user now lands on
  `/settings/payments` by default (pricing block, `PricingTable`, and the
  checkout/callback fallbacks). If the project pointed it somewhere else on
  purpose, keep its own `callbackUrl`.
- **Admin search**: the search boxes on users, payments, subscriptions, credits,
  tickets and invite codes are case-insensitive on every database. They also
  match the account's email and name, and an exact user ID. Subscription search
  used to be ignored by the API; it now filters.

### New, no action needed

- `atomic()` / `guard()` in `src/core/db/atomic.ts`. See AGENTS.md
  → "Atomic writes".
- Admin Agent API (`/admin/agent`), the conversion funnel, overview KPIs and the
  `analytics_report` operation. See `docs/admin-agent.md`.
- `src/lib/sql-search.ts` for admin list search.
- `src/components/user-cell.tsx` (`UserCell`): avatar + name + email that
  links to `/admin/users/$id`. Payments, subscriptions, credits and tickets
  open it in a new tab.
- Admin users list: ID column with copy, effective roles column, and a
  `utm_source` filter (`users_sources` operation, `GET /api/admin/users/sources`,
  `users.read`). The subscriptions and credits list APIs now also return
  `userName` / `userImage`.

## PavoAI verification mailbox pilot

To opt in on Cloudflare, bind a dedicated Workers KV namespace as
`VERIFICATION_MAIL` and set `vars.BACKLORA_MAIL_WEBSITE_ID` to the existing
PavoAI website ID. Keep the Worker secret `CONFIG_ENCRYPTION_KEY` configured.
The pilot requires both that ID and the `pavoai.net` website URL. No D1
migration is required.

In Email Routing for `pavoai.net`, add the exact recipient
`submit@pavoai.net` with the **Send to a Worker** action pointing at Backlora.
Review existing rules before adding the exact match. Use a freshly claimed
PavoAI task and regenerate its saved automation instructions. Older tasks
keep their original login identity for review.

Backlora keeps only the extracted code or link in an encrypted KV value with
a 10-minute expiry. It accepts DMARC-authenticated mail from the target domain
or its subdomains, and ignores messages that match multiple active tasks.
Some sites use unrelated sender or verification link domains and require manual
handling. Workers KV can take about a minute or longer to show a new message.
To roll back, disable the exact Email Routing rule and remove the pilot vars
and binding from the next deployment.

The retired shared mailbox is no longer a fallback. Projects without an
enabled Backlora mailbox return `verification_method: unavailable` and a
null login email. They can still run tasks without an account requirement.
Previous submission identity snapshots remain available for review. Replace
any old copied instructions before resuming an automation.

Google login is now configured in each website's product info. Add the nullable
`website.google_login_email` and `website_backlink.submission_auth_provider`
columns before deploying. Empty Google settings skip
Google-only sites, and existing projects start empty. The former PavoAI
environment variable is no longer used. The Google login endpoint still pins
an eligible task to that project's saved account before browser sign-in.

PavoAI commands copied from the website queue now default to the broader
eligible scope with known paid entries excluded. Recopy older commands so
the first request uses the selected scope and category rather than a generic
API example.

For multiple projects, set `vars.BACKLORA_SUBMISSION_DOMAINS` to a JSON string
mapping each approved website ID to its verified domain. Configure one exact
`submit@<domain>` Email Routing rule to Backlora for each entry. Website IDs
and domains must match the project URL, and each domain can serve only one
project. Retain the existing KV binding. No database migration is required.
The old single-site setting remains a fallback for installations that have
not configured the map. Copy fresh prompts before resuming older jobs.

## Website editor

The website editor no longer shows the Agent submission note field. Existing
notes remain stored and available through the Agent API.

## Project support mailboxes

An existing project support address can now serve as both the public contact
and the receive-only login address. Set `BACKLORA_SUPPORT_MAILBOXES` to a JSON
object mapping each exact support address to its website ID, for example
`{"support@example.com":"website-id"}`. Use the same address in the website's
public contact field. Set `BACKLORA_SUPPORT_MAIL_FORWARD_TO` to the shared,
verified Cloudflare Email Routing destination. Keep the `VERIFICATION_MAIL`
KV binding and `CONFIG_ENCRYPTION_KEY`.

Deploy the Worker with these settings before changing the existing exact
Email Routing rule for each connected address to **Send to a Worker**.
Backlora forwards each original message to the shared destination and stores
only a matching task's encrypted verification code or link. Verify ordinary
mail delivery to the shared destination and test code retrieval with a fresh
task before enabling more projects.
To roll back, first restore the exact rule to the original verified inbox,
then remove that address from the mapping.

The new address takes precedence over legacy mail routes configured for the
same project. Existing task identity snapshots follow the usual account review
flow. No database migration is required.

To use the existing Outlook forwarding rules, set
`BACKLORA_OUTLOOK_WEBSITE_OWNER_ID` to the Backlora user ID that owns the
projects and `BACKLORA_OUTLOOK_INBOX` to the approved Outlook.com inbox.
For that owner, a project's saved `support@` contact becomes its receive-only
login. Its tasks return `verification_method: outlook`, the Outlook inbox
identity and the mailbox URL. The runner uses the existing signed-in Ego
session. Other owners keep their configured verification method. Projects
without a saved support address have no email login in Outlook mode.
Existing direct Cloudflare forwards to Outlook can stay in place.

Refresh copied agent instructions to use the updated login recovery steps.
For Google-only sites, the runner checks for the project's exact approved
Google account and binds it before sign-in, even if the task initially lists
email as its login provider. For Outlook verification, the runner checks the
existing inbox session before requesting a code. It can refresh a stalled
inbox once and search both Inbox and Junk for a matching message. These
changes require no schema or mailbox configuration changes.

## Required Google account for backlink runs

Fill in the project's Google login email before copying or running a backlink
command. This address serves as the registration identity, the Google sign-in
account, and the Gmail inbox for verification in Ego. The separate public email
continues to receive general contact mail through its existing mail routing.
New tasks use the current project setting. Older attempts retain their original
identity and enter account review when it differs. Automatic website selection
skips projects that lack a Google login email. Existing copied commands should
be regenerated. No database migration is required.

## 2026-12-03 — Continue after an individual backlink blocker

New agent prompts apply account and reciprocal-link checks to the current
target only. They check for an existing public official badge before opening
the installation workflow. After reporting an individual blocker, the runner
continues to the next eligible task within the original batch limit.

Refresh older saved job prompts with `upgradeSubmissionRecoveryPrompt` or
copy a new prompt. No database migration is required.
