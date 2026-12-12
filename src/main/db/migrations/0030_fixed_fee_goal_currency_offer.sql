-- Three columns, added, never recreated (CLAUDE.md → migrations); each one's values for the rows already there are set
-- right here, once per database.
--
-- 1. The platform fee of a paid stage, fixed when it was paid: changing the fee of the platform or the project no
--    longer rewrites past months or «Гроші на платформах».
ALTER TABLE `payments` ADD `fee_percent` real;--> statement-breakpoint
-- The paid stages get exactly the fee every sum used until now (the project's, else its platform's, else 0): every
-- month sums the same before and after.
UPDATE `payments` SET `fee_percent` = coalesce(
  (SELECT `fee_percent` FROM `projects` WHERE `projects`.`id` = `payments`.`project_id`),
  (SELECT `platforms`.`default_fee_percent` FROM `projects` JOIN `platforms` ON `platforms`.`id` = `projects`.`platform_id`
    WHERE `projects`.`id` = `payments`.`project_id`),
  0
) WHERE `status` = 'paid';--> statement-breakpoint
-- 2. The currency of a goal: «Чистий дохід» over all platforms counted whichever currency had the most money, now
--    it counts only its own.
ALTER TABLE `goals` ADD `currency` text DEFAULT 'USD' NOT NULL;--> statement-breakpoint
-- A platform's goal counted the platform's currency; one over all platforms gets the currency with the most money
-- paid (USD when nothing was paid yet).
UPDATE `goals` SET `currency` = coalesce(
  (SELECT `currency` FROM `platforms` WHERE `platforms`.`id` = `goals`.`platform_id`),
  (SELECT `currency` FROM `payments` WHERE `status` = 'paid' GROUP BY `currency` ORDER BY sum(`amount`) DESC LIMIT 1),
  'USD'
);--> statement-breakpoint
-- 3. When an offer came: a «Відмова» after it no longer takes the offer out of the funnel.
ALTER TABLE `applications` ADD `offer_at` integer;--> statement-breakpoint
UPDATE `applications` SET `offer_at` = coalesce(`closed_at`, `updated_at`)
WHERE `status` IN ('offer', 'accepted');
