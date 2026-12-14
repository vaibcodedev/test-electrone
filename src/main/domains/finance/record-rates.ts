/**
 * The rate fixed on a record (`rate_to_base` / `rate_base`, migration 0034): incomes, my expenses and paid contract
 * stages in a currency other than the base. A record gets the rate of its own day as soon as Vault has it (the rates
 * service fills the days in); a new currency or another day clears it (a trigger), and it is fixed again. Written with
 * plain SQL: neither `updatedAt` nor anything the person sees changes (the phone's edits compare `updatedAt`).
 */
import type Database from 'better-sqlite3'
import type { Currency } from '@shared/domain/crm'
import { localDay, type RateBook, type RateSide } from '@shared/domain/finance'

/** An amount that has to be counted in the base: its currency and its day. */
export interface RateNeed {
  currency: Currency
  at: number
  side: RateSide
}

/** The tables whose records carry their rate, and which of their rows are mine and counted. */
const TABLES = [
  { table: 'incomes', at: 'at', side: 'sell', where: '1' },
  { table: 'expenses', at: 'at', side: 'buy', where: 'client_paid = 0' },
  {
    table: 'payments',
    at: 'paid_at',
    side: 'sell',
    where: "status = 'paid' AND paid_at IS NOT NULL"
  }
] as const

type Unrated = { id: string; currency: string; at: number }

export class RecordRates {
  constructor(
    private readonly db: { readonly sqlite: Database.Database },
    /** Amounts counted in the base that are no records of their own: connects, interest, withdrawal fees. */
    private readonly derived: (base: Currency) => RateNeed[] = () => []
  ) {}

  private unrated(base: Currency): { t: (typeof TABLES)[number]; rows: Unrated[] }[] {
    return TABLES.map((t) => ({
      t,
      rows: this.db.sqlite
        .prepare(
          `SELECT id, currency, ${t.at} AS at FROM ${t.table}
           WHERE ${t.where} AND currency IS NOT ? AND (rate_to_base IS NULL OR rate_base IS NOT ?)`
        )
        .all(base, base) as Unrated[]
    }))
  }

  /** Fixes the rate of every record the book knows the day of; the number still without one. */
  stamp(book: RateBook): number {
    let left = 0
    const writes: { table: string; id: string; rate: number }[] = []
    for (const { t, rows } of this.unrated(book.base))
      for (const r of rows) {
        const rate = book.rate(r.currency, r.at, t.side)
        if (rate === null) left++
        else writes.push({ table: t.table, id: r.id, rate })
      }
    if (writes.length)
      this.db.sqlite.transaction(() => {
        for (const w of writes)
          this.db.sqlite
            .prepare(`UPDATE ${w.table} SET rate_to_base = ?, rate_base = ? WHERE id = ?`)
            .run(w.rate, book.base, w.id)
      })()
    return left
  }

  /** The days whose rates are still needed (newest first): records without a rate and derived amounts alike. */
  neededDays(book: RateBook): string[] {
    const days = new Set<string>()
    for (const { t, rows } of this.unrated(book.base))
      for (const r of rows) if (book.rate(r.currency, r.at, t.side) === null) days.add(localDay(r.at))
    for (const n of this.derived(book.base))
      if (book.rate(n.currency, n.at, n.side) === null) days.add(localDay(n.at))
    return [...days].sort().reverse()
  }
}
