-- A retainer is no longer billed while its project is «На паузі». Two columns, added, never recreated (CLAUDE.md →
-- migrations): when the current pause began, and the days of the earlier pauses (none are known — 0).
ALTER TABLE `projects` ADD `paused_at` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `paused_days` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- The moment of pausing was not stored: a paused project's last change is the closest known one (it is no earlier than
-- the pause). The months billed up to it stay the same; only the months after it stop. Runs once per database.
UPDATE `projects` SET `paused_at` = `updated_at` WHERE `status` = 'paused';
