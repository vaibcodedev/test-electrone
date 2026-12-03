-- «Закладки» become plain links by default: the site's own data (description, name, favicon, picture) and the
-- «У читанні» switch. Added, never recreated (CLAUDE.md → migrations).
ALTER TABLE `bookmarks` ADD `description` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `site_name` text;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `favicon_path` text;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `image_path` text;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `reading` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `last_opened_at` integer;--> statement-breakpoint
ALTER TABLE `bookmarks` ADD `meta_fetched_at` integer;--> statement-breakpoint
-- Bookmarks the person already tracked (a status past the queue, some progress or a rating) stay in reading mode.
-- Part of this migration, so it runs exactly once per database: a switch turned off later is never touched again.
UPDATE `bookmarks` SET `reading` = 1 WHERE `status` <> 'queue' OR `progress` > 0 OR `rating` > 0;
