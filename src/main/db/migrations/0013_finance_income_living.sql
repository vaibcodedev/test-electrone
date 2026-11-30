-- Finance stage 1: other income (one-off + regular templates), «На життя» limits, «обов’язковий» on regular payments. Only new tables and ADD COLUMN: existing rows keep their data, old regular payments become essential.
CREATE TABLE `incomes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`kind` text DEFAULT 'other' NOT NULL,
	`at` integer NOT NULL,
	`regular_id` text,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `incomes_at_idx` ON `incomes` (`at`);--> statement-breakpoint
CREATE INDEX `incomes_regular_idx` ON `incomes` (`regular_id`);--> statement-breakpoint
CREATE TABLE `living_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`category` text NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`amount` real NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `living_limits_category_currency` ON `living_limits` (`category`,`currency`);--> statement-breakpoint
CREATE TABLE `regular_incomes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`kind` text DEFAULT 'salary' NOT NULL,
	`day` integer DEFAULT 1 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`started_at` integer,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `subscriptions` ADD `essential` integer DEFAULT true NOT NULL;