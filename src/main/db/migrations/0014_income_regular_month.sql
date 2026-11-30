-- The month a received regular income belongs to, kept apart from its date: moving the date of a salary to the next
-- month must neither leave its month «not received» nor let that month get a second one. Added, never recreated.
ALTER TABLE `incomes` ADD `regular_month` text;
--> statement-breakpoint
-- Incomes received before the column: their month is the month of their date, in local time like the app's
-- monthKey(). Runs once per database (the migrator records it).
UPDATE `incomes` SET `regular_month` = strftime('%Y-%m', `at` / 1000, 'unixepoch', 'localtime')
WHERE `regular_id` IS NOT NULL AND `regular_month` IS NULL;
