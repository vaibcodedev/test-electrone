CREATE TABLE `cash_balances` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `fin_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`title` text NOT NULL,
	`kind` text DEFAULT 'save' NOT NULL,
	`amount` real,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`deadline` text NOT NULL,
	`start_month` text NOT NULL,
	`saved` real DEFAULT 0 NOT NULL,
	`cushion_months` integer,
	`debt_ids` text,
	`debt_order` text DEFAULT 'deadline' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`position` real DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `plan_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`base_currency` text DEFAULT 'UAH' NOT NULL,
	`income_mode` text DEFAULT 'median' NOT NULL,
	`income_own` real,
	`margin` real DEFAULT 0 NOT NULL,
	`rates` text DEFAULT '[]' NOT NULL,
	`other_spending` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL
);
