/**
 * Money of different currencies as one number in the base currency (`settings.baseCurrency` of the plans, UAH by
 * default): every amount at the rate of its own day — the rate fixed on the record (`rateToBase` against `rateBase`),
 * else the rate of that day Vault keeps (`exchange_rate_days`: the NBU's official one, or the bank's latest for today
 * and yesterday). An amount without a rate is never mixed into the number: it stays apart («ще 5 $ без курсу») until
 * the rate is filled in. Pure: main builds the book, every sum and the tests count with it.
 */

import type { Currency } from '../crm'
import type { RatePrices } from '../exchange-rates'
import type { MoneyByCurrency } from './report'

/**
 * sell — money that came in (income, a paid stage, a fee taken of it): what 1 unit brings when sold;
 * buy — money spent (an expense, connects, interest): what 1 unit costs.
 */
export type RateSide = 'sell' | 'buy'

/** The rate fixed on a record: 1 unit of its currency in `rateBase`. null — not filled in yet. */
export interface RecordRate {
  rateToBase: number | null
  rateBase: string | null
}

/** A record in the base currency: its amount at the rate of its day (null — the rate is not known yet). */
export interface RowInBase {
  base: Currency
  amount: number | null
  /** 1 unit of the record's currency in `base`. */
  rate: number | null
  /** yyyy-mm-dd: the day the rate is for (the operation's day). */
  day: string
}

const UAH = 'UAH'

export const r2 = (n: number): number => Math.round(n * 100) / 100

const r6 = (n: number): number => Math.round(n * 1e6) / 1e6

/** Local calendar day yyyy-mm-dd (never UTC: the day of the operation as the person sees it). */
export function localDay(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * 1 unit of `currency` in `base` by the rates of one day against UAH. Selling: the currency sold for UAH at the
 * bank's buying price, the UAH spent on `base` at its selling one; buying: what 1 unit costs in UAH, over what 1 unit
 * of `base` brings. The NBU has one price, so both sides are the same there. null — a rate of the pair is unknown.
 */
export function dayRate(
  rates: readonly RatePrices[],
  currency: string,
  base: string,
  side: RateSide
): number | null {
  if (currency === base) return 1
  const of = (c: string): RatePrices | undefined => rates.find((r) => r.currency === c)
  const value =
    side === 'sell'
      ? (currency === UAH ? 1 : of(currency)?.sell) // what selling it brings in UAH
      : (currency === UAH ? 1 : of(currency)?.buy) // what buying it costs in UAH
  const unit =
    side === 'sell'
      ? (base === UAH ? 1 : of(base)?.buy) // UAH that buy 1 unit of base
      : (base === UAH ? 1 : of(base)?.sell) // UAH 1 unit of base brings
  if (!value || !unit) return null
  return r6(value / unit)
}

/**
 * The rates Vault keeps by day, for one base currency. A record's own rate wins when it is against this base; else
 * the rate of the record's day; else none (the amount stays apart).
 */
export class RateBook {
  constructor(
    readonly base: Currency,
    private readonly days: ReadonlyMap<string, readonly RatePrices[]> = new Map()
  ) {}

  /** 1 unit of `currency` in the base on the day of `at`; 1 for the base itself; null — not known yet. */
  rate(currency: string, at: number, side: RateSide, own?: RecordRate | null): number | null {
    if (currency === this.base) return 1
    if (own?.rateToBase && own.rateToBase > 0 && own.rateBase === this.base) return own.rateToBase
    const rates = this.days.get(localDay(at))
    return rates ? dayRate(rates, currency, this.base, side) : null
  }

  /** A record's line in the base (undefined for one in the base itself: nothing to say). */
  row(
    amount: number,
    currency: string,
    at: number,
    side: RateSide,
    own?: RecordRate | null
  ): RowInBase | undefined {
    if (currency === this.base) return undefined
    const rate = this.rate(currency, at, side, own)
    return {
      base: this.base,
      amount: rate === null ? null : r2(amount * rate),
      rate,
      day: localDay(at)
    }
  }
}

/** One currency inside a sum in the base: how much came in it (with a rate) and what that is in the base. */
export interface BasePart {
  currency: Currency
  amount: number
  inBase: number
}

/** A sum in the base currency. */
export interface BaseMoney {
  base: Currency
  /** Everything with a known rate, in `base`: the one number shown. */
  total: number
  /** By the currency it came in (the base included), biggest first: the breakdown under the number. */
  parts: BasePart[]
  /** Amounts whose rate is not known yet («курс уточнюється»): never in `total`. */
  pending: MoneyByCurrency
}

export const emptyBase = (base: Currency): BaseMoney => ({ base, total: 0, parts: [], pending: {} })

/** Adds amounts one by one, each at its own rate. */
export class BaseTally {
  private readonly parts = new Map<Currency, { amount: number; inBase: number }>()
  private readonly pending: MoneyByCurrency = {}
  private total = 0

  constructor(readonly base: Currency) {}

  /** `rate` — 1 unit of `currency` in the base (1 for the base itself); null — not known yet. */
  add(amount: number, currency: Currency, rate: number | null): this {
    if (!amount) return this
    if (rate === null) {
      this.pending[currency] = r2((this.pending[currency] ?? 0) + amount)
      return this
    }
    const inBase = currency === this.base ? amount : amount * rate
    const p = this.parts.get(currency) ?? { amount: 0, inBase: 0 }
    p.amount += amount
    p.inBase += inBase
    this.parts.set(currency, p)
    this.total += inBase
    return this
  }

  money(): BaseMoney {
    return {
      base: this.base,
      total: r2(this.total),
      parts: sortParts(
        [...this.parts].map(([currency, p]) => ({
          currency,
          amount: r2(p.amount),
          inBase: r2(p.inBase)
        }))
      ),
      pending: clean(this.pending)
    }
  }
}

const sortParts = (parts: BasePart[]): BasePart[] =>
  parts
    .filter((p) => p.amount !== 0 || p.inBase !== 0)
    .sort((a, b) => Math.abs(b.inBase) - Math.abs(a.inBase))

const clean = (m: MoneyByCurrency): MoneyByCurrency =>
  Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined && Math.abs(v) >= 0.005))

/** `a + b + …` (all in the same base): totals add, each currency's part adds, amounts without a rate add apart. */
export function basePlus(a: BaseMoney, ...bs: BaseMoney[]): BaseMoney {
  return combine(a, bs, 1)
}

/** `a − b − …`: profit = income − spending, each currency's part and the amounts without a rate alike. */
export function baseMinus(a: BaseMoney, ...bs: BaseMoney[]): BaseMoney {
  return combine(a, bs, -1)
}

function combine(a: BaseMoney, bs: BaseMoney[], sign: 1 | -1): BaseMoney {
  const parts = new Map<Currency, { amount: number; inBase: number }>()
  const pending: MoneyByCurrency = {}
  let total = a.total
  const take = (m: BaseMoney, k: number): void => {
    for (const p of m.parts) {
      const cur = parts.get(p.currency) ?? { amount: 0, inBase: 0 }
      cur.amount += k * p.amount
      cur.inBase += k * p.inBase
      parts.set(p.currency, cur)
    }
    for (const [c, v] of Object.entries(m.pending))
      pending[c as Currency] = r2((pending[c as Currency] ?? 0) + k * (v ?? 0))
  }
  take(a, 1)
  for (const b of bs) {
    total += sign * b.total
    take(b, sign)
  }
  return {
    base: a.base,
    total: r2(total),
    parts: sortParts(
      [...parts].map(([currency, p]) => ({
        currency,
        amount: r2(p.amount),
        inBase: r2(p.inBase)
      }))
    ),
    pending: clean(pending)
  }
}

/** Something waits for its rate. */
export const hasPending = (m: BaseMoney | undefined): boolean =>
  !!m && Object.keys(m.pending).length > 0

/** Nothing at all: no rated amount and nothing waiting. */
export const isEmptyBase = (m: BaseMoney | undefined): boolean =>
  !m || (m.parts.length === 0 && !hasPending(m))

/** Some of it came in a currency other than the base (the breakdown is worth showing). */
export const hasForeign = (m: BaseMoney | undefined): boolean =>
  !!m && (m.parts.some((p) => p.currency !== m.base) || hasPending(m))
