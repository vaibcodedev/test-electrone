/**
 * Exchange rates Vault takes from a bank by itself (main: services/rates): the latest one per currency, against the
 * hryvnia, from the person's side — `sell` is what 1 unit brings when they sell it (the bank buys), `buy` is what
 * 1 unit costs them (the bank sells). A rate the person typed always wins over these (plans' settings, a withdrawal).
 */

import { CURRENCIES, type Currency } from './crm'

export const RATE_SOURCES = ['monobank', 'nbu'] as const
export type RateSource = (typeof RATE_SOURCES)[number]

/** How a source is named to the person. NBU has one official price: selling and buying are the same there. */
export const RATE_SOURCE_LABEL: Record<RateSource, string> = {
  monobank: 'monobank',
  nbu: 'НБУ (офіційний)'
}

/** The latest rate of a foreign currency against UAH. */
export interface ExchangeRate {
  currency: Currency
  /** UAH for 1 unit when selling it. */
  sell: number
  /** UAH 1 unit costs when buying it. */
  buy: number
  source: RateSource
  /** When Vault received it (its own clock). */
  fetchedAt: number
}

/** Settings → «Курси валют» and every form that offers a rate. */
export interface ExchangeRatesState {
  /** «Підтягувати курси автоматично». Off — no request, and no rate of the bank is offered anywhere. */
  enabled: boolean
  /** false — «Тестовий режим»: its data never asks the bank. */
  available: boolean
  /** The latest rates (only while `enabled`). */
  rates: ExchangeRate[]
  /** The last refresh that failed, for the person (null — the last one went through or none was tried). */
  error: string | null
}

export type RatesRefreshResult =
  | { ok: true; state: ExchangeRatesState }
  | {
      ok: false
      /** Why, for the person. */
      message: string
      state: ExchangeRatesState
    }

/** A foreign currency's rates in another (base) currency, crossed through UAH. */
export interface BaseRate {
  currency: Currency
  sell: number
  buy: number
  source: RateSource
  at: number
}

const UAH = 'UAH'

/** What a cross needs of a rate (the phone's copy carries only this, with the currency as a plain string). */
export type RatePrices = Pick<ExchangeRate, 'sell' | 'buy'> & { currency: string }

const round = (n: number): number => Math.round(n * 1e6) / 1e6

/**
 * What 1 unit of `from` brings in `to` when it is sold: sold for UAH at the bank's buying price, the UAH spent on `to`
 * at its selling price. null — a rate of the pair is unknown.
 */
export function pairRate(rates: readonly RatePrices[], from: string, to: string): number | null {
  if (from === to) return 1
  const into = from === UAH ? 1 : rates.find((r) => r.currency === from)?.sell
  const out = to === UAH ? 1 : rates.find((r) => r.currency === to)?.buy
  if (!into || !out) return null
  return round(into / out)
}

/**
 * Every other currency of Vault in `base`: selling it brings `pairRate(c → base)`, buying it costs what selling
 * `base` for it takes. The older of the two rates crossed dates it (and names its source).
 */
export function ratesIn(base: Currency, rates: ExchangeRate[]): BaseRate[] {
  const of = (c: Currency): ExchangeRate | undefined => rates.find((r) => r.currency === c)
  const out: BaseRate[] = []
  for (const c of CURRENCIES) {
    if (c === base) continue
    const sell = pairRate(rates, c, base)
    // What 1 unit of c costs in UAH, over what 1 unit of base brings: the same as 1 / pairRate(base → c), unrounded.
    const cost = c === UAH ? 1 : of(c)?.buy
    const back = base === UAH ? 1 : of(base)?.sell
    if (!sell || !cost || !back) continue
    const used = [of(c), of(base)].filter((r): r is ExchangeRate => !!r)
    const oldest = used.reduce((a, b) => (b.fetchedAt < a.fetchedAt ? b : a))
    out.push({
      currency: c,
      sell,
      buy: round(cost / back),
      source: oldest.source,
      at: oldest.fetchedAt
    })
  }
  return out
}
