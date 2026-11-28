CREATE TABLE `backlink_batch_member` (
	`batch_id` text NOT NULL,
	`library_id` text NOT NULL,
	PRIMARY KEY(`batch_id`, `library_id`),
	FOREIGN KEY (`batch_id`) REFERENCES `backlink_import_batch`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`library_id`) REFERENCES `user_backlink`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_backlink_batch_member_library` ON `backlink_batch_member` (`library_id`);
--> statement-breakpoint
INSERT INTO `backlink_batch_member` (`batch_id`, `library_id`)
SELECT b.id, u.id
FROM `user_backlink` u
JOIN `backlink_import_batch` b ON b.id = u.batch_id AND b.user_id = u.user_id;
--> statement-breakpoint
-- Keep named imports from the previous Worker visible during the rollout.
CREATE TRIGGER `backlink_batch_legacy_insert`
AFTER INSERT ON `user_backlink`
WHEN NEW.batch_id IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO `backlink_batch_member` (`batch_id`, `library_id`)
  SELECT id, NEW.id FROM `backlink_import_batch`
  WHERE id = NEW.batch_id AND user_id = NEW.user_id;
END;
--> statement-breakpoint
CREATE TRIGGER `backlink_batch_legacy_update`
AFTER UPDATE OF batch_id ON `user_backlink`
WHEN OLD.batch_id IS NOT NEW.batch_id
BEGIN
  DELETE FROM `backlink_batch_member`
  WHERE batch_id = OLD.batch_id AND library_id = OLD.id;
  INSERT OR IGNORE INTO `backlink_batch_member` (`batch_id`, `library_id`)
  SELECT id, NEW.id FROM `backlink_import_batch`
  WHERE id = NEW.batch_id AND user_id = NEW.user_id;
END;
