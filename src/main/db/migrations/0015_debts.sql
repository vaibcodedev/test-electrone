-- Finance stage 2: debts and their history. Only new tables: no existing row is touched. The balance is never stored (start balance + entries).
CREATE TABLE `debt_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`debt_id` text NOT NULL,
	`kind` text NOT NULL,
	`at` integer NOT NULL,
	`amount` real NOT NULL,
	`charge` real,
	`spent` real,
	`spent_currency` text,
	`for_month` text,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`debt_id`) REFERENCES `debts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `debt_entries_debt_idx` ON `debt_entries` (`debt_id`,`at`);--> statement-breakpoint
CREATE TABLE `debts` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`title` text NOT NULL,
	`direction` text DEFAULT 'owe' NOT NULL,
	`kind` text DEFAULT 'plain' NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`start_balance` real NOT NULL,
	`start_at` integer NOT NULL,
	`due_at` integer,
	`min_payment` real,
	`min_percent` real,
	`pay_day` integer,
	`rate` real,
	`rate_period` text DEFAULT 'year' NOT NULL,
	`grace_until` integer,
	`payments_left` integer,
	`monthly_fee` real,
	`fee_stops_early` integer DEFAULT false NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
