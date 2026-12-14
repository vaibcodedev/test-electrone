/**
 * The `exchange_rate_days` table (migration 0034): the rates of past days against UAH — the NBU's official rate of a
 * date, or the bank's latest for today and yesterday. A day is written once and never overwritten (its rate does not
 * change). Service data: outside the drizzle schema and the JSON export.
 */
import type Database from 'better-sqlite3'
import { CURRENCIES } from '@shared/domain/crm'
import type { RatePrices, RateSource } from '@shared/domain/exchange-rates'
import type { SourceRate } from './sources'

type Raw = { day: string; currency: string; sell: number; buy: number }

const known = (r: Raw): boolean =>
  (CURRENCIES as readonly string[]).includes(r.currency) && r.sell > 0 && r.buy > 0

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

export class DayRateStore {
  /** `db.sqlite` is read on every call: a restored backup swaps the connection. */
  constructor(private readonly db: { readonly sqlite: Database.Database }) {}

  /** Every kept day: yyyy-mm-dd → its rates against UAH. */
  all(): Map<string, RatePrices[]> {
    const out = new Map<string, RatePrices[]>()
    for (const r of (
      this.db.sqlite
        .prepare('SELECT day, currency, sell, buy FROM exchange_rate_days')
        .all() as Raw[]
    ).filter(known)) {
      const list = out.get(r.day) ?? []
      list.push({ currency: r.currency, sell: r.sell, buy: r.buy })
      out.set(r.day, list)
    }
    return out
  }

  /** The days kept. */
  days(): Set<string> {
    return new Set(
      (
        this.db.sqlite.prepare('SELECT DISTINCT day FROM exchange_rate_days').all() as {
          day: string
        }[]
      ).map((r) => r.day)
    )
  }

  /** Keeps a day's rates; one already kept stays as it was (a day's rate is written once). */
  put(day: string, rates: SourceRate[], source: RateSource, at: number): void {
    if (!DAY_RE.test(day) || !rates.length) return
    const stmt = this.db.sqlite.prepare(
      `INSERT OR IGNORE INTO exchange_rate_days (day, currency, sell, buy, source, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    this.db.sqlite.transaction(() => {
      for (const r of rates) stmt.run(day, r.currency, r.sell, r.buy, source, at)
    })()
  }
}
