/**
 * The `exchange_rates` table (migration 0033): the latest rate of each currency against UAH, one row per currency —
 * a refresh overwrites it, no history is kept. Service data: outside the drizzle schema and the JSON export.
 */
import type Database from 'better-sqlite3'
import { CURRENCIES, type Currency } from '@shared/domain/crm'
import { RATE_SOURCES, type ExchangeRate, type RateSource } from '@shared/domain/exchange-rates'
import type { SourceRate } from './sources'

type Raw = { currency: string; sell: number; buy: number; source: string; fetched_at: number }

const known = (r: Raw): boolean =>
  (CURRENCIES as readonly string[]).includes(r.currency) &&
  (RATE_SOURCES as readonly string[]).includes(r.source) &&
  r.sell > 0 &&
  r.buy > 0

export class ExchangeRateStore {
  /** `db.sqlite` is read on every call: a restored backup swaps the connection. */
  constructor(private readonly db: { readonly sqlite: Database.Database }) {}

  /** Every stored rate (a row a newer version wrote in an unknown shape is skipped). */
  all(): ExchangeRate[] {
    return (this.db.sqlite.prepare('SELECT * FROM exchange_rates ORDER BY currency').all() as Raw[])
      .filter(known)
      .map((r) => ({
        currency: r.currency as Currency,
        sell: r.sell,
        buy: r.buy,
        source: r.source as RateSource,
        fetchedAt: r.fetched_at
      }))
  }

  /** When the freshest rate came (ms); null — none yet. */
  newest(): number | null {
    const r = this.db.sqlite.prepare('SELECT max(fetched_at) AS at FROM exchange_rates').get() as {
      at: number | null
    }
    return r.at
  }

  /** Writes the rates of one answer over the previous ones of those currencies; the rest stay as they were. */
  put(rates: SourceRate[], source: RateSource, at: number): void {
    const stmt = this.db.sqlite.prepare(
      `INSERT INTO exchange_rates (currency, sell, buy, source, fetched_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(currency) DO UPDATE SET sell = excluded.sell, buy = excluded.buy, source = excluded.source,
       fetched_at = excluded.fetched_at`
    )
    this.db.sqlite.transaction(() => {
      for (const r of rates) stmt.run(r.currency, r.sell, r.buy, source, at)
    })()
  }
}
