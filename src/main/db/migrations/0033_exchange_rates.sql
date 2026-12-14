-- Exchange rates Vault takes from a bank by itself (src/main/services/rates): the latest one per currency against
-- UAH, overwritten by each refresh — no history. Service data, not the person's records: not modelled in the drizzle
-- schema and not in the JSON export. A new table only: nothing existing is touched.
-- `sell` — UAH for 1 unit when the person sells it (the bank buys), `buy` — UAH 1 unit costs them (the bank sells);
-- `source` — monobank / nbu; `fetched_at` — when Vault received it (ms).
CREATE TABLE `exchange_rates` (
  `currency` text PRIMARY KEY NOT NULL,
  `sell` real NOT NULL,
  `buy` real NOT NULL,
  `source` text NOT NULL,
  `fetched_at` integer NOT NULL
);
