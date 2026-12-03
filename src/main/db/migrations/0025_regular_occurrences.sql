-- Weekly and daily regular incomes, and the month a regular payment was paid for. Columns are only added, never
-- recreated: old rows keep working as they are.
ALTER TABLE `expenses` ADD `regular_month` text;--> statement-breakpoint
ALTER TABLE `incomes` ADD `regular_key` text;--> statement-breakpoint
ALTER TABLE `regular_incomes` ADD `period` text DEFAULT 'month' NOT NULL;--> statement-breakpoint
ALTER TABLE `regular_incomes` ADD `weekday` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `regular_incomes` ADD `every_weeks` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `regular_incomes` ADD `weekdays_only` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Every regular income so far is monthly: the occurrence it was received for is its month. Runs once per database.
UPDATE `incomes` SET `regular_key` = `regular_month`
WHERE `regular_id` IS NOT NULL AND `regular_month` IS NOT NULL AND `regular_key` IS NULL;--> statement-breakpoint
-- Regular payments paid before the column were found by the month of their date: keep exactly that, in local time like
-- the app's monthKey(). From now on moving the date no longer moves the «оплачено» mark.
UPDATE `expenses` SET `regular_month` = strftime('%Y-%m', `at` / 1000, 'unixepoch', 'localtime')
WHERE `subscription_id` IS NOT NULL AND `regular_month` IS NULL;
