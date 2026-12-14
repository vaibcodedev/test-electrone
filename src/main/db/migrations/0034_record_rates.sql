-- Sums in the base currency at the rate of each operation's day (shared/domain/finance/convert.ts). Additive only:
-- columns added, one service table and three triggers created; no table recreated, no existing value changed.
--
-- 1. The rate fixed on a record: 1 unit of its currency in `rate_base` (the base currency at the time). The rows already
--    here get none: the migration never goes to the network — the rates service fills them in later, by the NBU's rate
--    of each record's day; until then such a record is counted apart («курс уточнюється»).
ALTER TABLE `expenses` ADD `rate_to_base` real;--> statement-breakpoint
ALTER TABLE `expenses` ADD `rate_base` text;--> statement-breakpoint
ALTER TABLE `incomes` ADD `rate_to_base` real;--> statement-breakpoint
ALTER TABLE `incomes` ADD `rate_base` text;--> statement-breakpoint
ALTER TABLE `payments` ADD `rate_to_base` real;--> statement-breakpoint
ALTER TABLE `payments` ADD `rate_base` text;--> statement-breakpoint
-- 2. A new currency or another day makes the fixed rate wrong: it is cleared (whatever path changed the record — a form,
--    the phone, «Скасувати»), and the rates service fixes the right one again.
CREATE TRIGGER `expenses_rate_reset` AFTER UPDATE OF `currency`, `at` ON `expenses`
WHEN NEW.`currency` IS NOT OLD.`currency` OR NEW.`at` IS NOT OLD.`at` BEGIN
  UPDATE `expenses` SET `rate_to_base` = NULL, `rate_base` = NULL WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `incomes_rate_reset` AFTER UPDATE OF `currency`, `at` ON `incomes`
WHEN NEW.`currency` IS NOT OLD.`currency` OR NEW.`at` IS NOT OLD.`at` BEGIN
  UPDATE `incomes` SET `rate_to_base` = NULL, `rate_base` = NULL WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `payments_rate_reset` AFTER UPDATE OF `currency`, `paid_at` ON `payments`
WHEN NEW.`currency` IS NOT OLD.`currency` OR NEW.`paid_at` IS NOT OLD.`paid_at` BEGIN
  UPDATE `payments` SET `rate_to_base` = NULL, `rate_base` = NULL WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
-- 3. The rates of past days (src/main/services/rates/day-store.ts): one row per day and currency against UAH — the NBU's
--    official rate of that date, or the bank's latest for today and yesterday. Written once, never overwritten: a day's
--    rate does not change. Service data like `exchange_rates`: not in the drizzle schema, not in the JSON export.
CREATE TABLE `exchange_rate_days` (
  `day` text NOT NULL,
  `currency` text NOT NULL,
  `sell` real NOT NULL,
  `buy` real NOT NULL,
  `source` text NOT NULL,
  `fetched_at` integer NOT NULL,
  PRIMARY KEY (`day`, `currency`)
);
