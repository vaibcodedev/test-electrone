CREATE TABLE `plan_contributions` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`amount` real NOT NULL,
	`currency` text DEFAULT 'UAH' NOT NULL,
	`at` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `fin_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plan_contributions_plan_idx` ON `plan_contributions` (`plan_id`,`at`);--> statement-breakpoint
ALTER TABLE `debts` ADD `start_paid` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `fin_plans` ADD `saved_currency` text;--> statement-breakpoint
ALTER TABLE `fin_plans` ADD `saved_at` integer;--> statement-breakpoint
-- «Уже відкладено» keeps its currency from now on: until now it was read in the target's currency (a payoff plan and a
-- cushion of N months — the base one), so that is what the stored amounts are in.
UPDATE `fin_plans` SET `saved_currency` = CASE
  WHEN `kind` = 'payoff' OR (`kind` = 'cushion' AND `cushion_months` IS NOT NULL AND (`amount` IS NULL OR `amount` <= 0))
    THEN COALESCE((SELECT `base_currency` FROM `plan_settings` WHERE `id` = 'main'), 'UAH')
  ELSE `currency` END;--> statement-breakpoint
-- Stated no later than the plan was made: repayments recorded since then are taken from a payoff plan's «Уже відкладено»
-- (it may count a payment twice if the field was already lowered by hand — never once too few).
UPDATE `fin_plans` SET `saved_at` = `created_at`;
