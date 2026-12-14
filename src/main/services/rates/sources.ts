/**
 * The banks Vault asks for exchange rates and how their answers are read. Two fixed addresses, no key, no parameter
 * from the person: monobank first (a selling and a buying price; only a cross rate for some currencies), the NBU's
 * official rate when monobank does not answer (one price — selling and buying are the same there).
 */
import { z } from 'zod'
import { CURRENCIES, type Currency } from '@shared/domain/crm'
import type { RateSource } from '@shared/domain/exchange-rates'

/** The only addresses asked (by `RateSource`): nothing else is ever requested. */
export const RATES_URL: Record<RateSource, string> = {
  /** Cached by the bank and renewed at most once in 5 minutes (api.monobank.ua/docs, «Публічні дані»). */
  monobank: 'https://api.monobank.ua/bank/currency',
  nbu: 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json'
}

/**
 * The NBU's official rates of one past date (yyyy-mm-dd): the same host and list, the date as its only parameter
 * (bank.gov.ua/ua/open-data/api-dev). Anything but a date is refused — nothing else ever goes into the address.
 */
export function nbuDayUrl(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) throw new Error('not a day')
  return `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?date=${m[1]}${m[2]}${m[3]}&json`
}

/** A rate read from a source, against UAH, from the person's side. */
export interface SourceRate {
  currency: Currency
  sell: number
  buy: number
}

/** ISO 4217 numeric codes of the currencies Vault knows (UAH — 980, the other side of every rate). */
const ISO: Partial<Record<Currency, number>> = { USD: 840, EUR: 978, PLN: 985, GBP: 826 }
const UAH_CODE = 980

const FOREIGN = CURRENCIES.filter((c) => c !== 'UAH')

/** A sane rate against UAH (the plans take at most 1 000 per unit). */
const sane = (n: number | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 1000

/**
 * The rows of a list that have the shape, each checked on its own: a broken row of a currency Vault does not use (a
 * `null` rate of an exotic one) never throws away the rows it does use. Not a list — none.
 */
function rowsOf<T>(body: unknown, row: z.ZodType<T>): T[] | null {
  if (!Array.isArray(body)) return null
  return body.flatMap((r) => {
    const ok = row.safeParse(r)
    return ok.success ? [ok.data] : []
  })
}

const monobankRow = z.object({
  currencyCodeA: z.number(),
  currencyCodeB: z.number(),
  rateBuy: z.number().optional(),
  rateSell: z.number().optional(),
  rateCross: z.number().optional()
})

/**
 * monobank's list: the pairs «currency → UAH». The bank buys at `rateBuy` (the person sells) and sells at `rateSell`;
 * a pair with `rateCross` only has one price for both. The lower price is always the selling one: an answer with
 * the two swapped never makes buying cheaper than selling.
 */
export function parseMonobank(body: unknown): SourceRate[] {
  const list = rowsOf(body, monobankRow)
  if (!list) return []
  const out: SourceRate[] = []
  for (const c of FOREIGN) {
    const row = list.find((r) => r.currencyCodeA === ISO[c] && r.currencyCodeB === UAH_CODE)
    if (!row) continue
    const prices =
      sane(row.rateBuy) && sane(row.rateSell)
        ? [row.rateBuy, row.rateSell]
        : sane(row.rateCross)
          ? [row.rateCross]
          : null
    if (!prices) continue
    out.push({ currency: c, sell: Math.min(...prices), buy: Math.max(...prices) })
  }
  return out
}

const nbuRow = z.object({ cc: z.string(), rate: z.number() })

/** The NBU's list: the official rate of each currency in UAH (`cc` — the letter code). */
export function parseNbu(body: unknown): SourceRate[] {
  const list = rowsOf(body, nbuRow)
  if (!list) return []
  const out: SourceRate[] = []
  for (const c of FOREIGN) {
    const rate = list.find((r) => r.cc === c)?.rate
    if (sane(rate)) out.push({ currency: c, sell: rate, buy: rate })
  }
  return out
}

export const PARSE: Record<RateSource, (body: unknown) => SourceRate[]> = {
  monobank: parseMonobank,
  nbu: parseNbu
}
