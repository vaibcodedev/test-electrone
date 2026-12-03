CREATE TABLE `time_records` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`minutes` integer DEFAULT 0 NOT NULL,
	`billable` integer DEFAULT true NOT NULL,
	`source` text DEFAULT 'timer' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `time_records_entity_idx` ON `time_records` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `time_records_started_idx` ON `time_records` (`started_at`);--> statement-breakpoint
-- The app-wide timer (TimerService) keeps every record of time here. The CRM log is copied once per database (the
-- migrator records it): same ids, the project as the owner, source 'crm'; a running entry stays running. The old
-- table is left as it was (frozen, never dropped — CLAUDE.md → migrations), so nothing can be lost by this step.
INSERT INTO `time_records` (`id`, `entity_type`, `entity_id`, `description`, `started_at`, `ended_at`, `minutes`, `billable`, `source`, `created_at`)
SELECT `id`, 'project', `project_id`, `description`, `started_at`, `ended_at`, `minutes`, `billable`, 'crm', `created_at`
FROM `time_entries`;
