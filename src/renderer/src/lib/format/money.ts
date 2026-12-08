import { CURRENCIES, type Currency } from '@shared/domain/crm'
import type { MoneyByCurrency } from '@shared/domain/finance'

/**
 * Non-zero entries of a per-currency amount, always in the order of CURRENCIES (USD, EUR, UAH, PLN, GBP). Not
 * «largest first»: amounts in different currencies don't compare, and the tiles side by side listed the same
 * currencies in different orders.
 */
export function moneyEntries(m: MoneyByCurrency | undefined): [Currency, number][] {
  return (Object.entries(m ?? {}) as [Currency, number][])
    .filter(([, v]) => Math.abs(v ?? 0) >= 0.005)
    .sort((a, b) => CURRENCIES.indexOf(a[0]) - CURRENCIES.indexOf(b[0]))
}

/**
 * The main figure of a per-currency amount and the rest: a low tile or a card window shows one sum big, the other
 * currencies beside it («+ 150 EUR», «+1») — never added up into one number.
 */
export function splitMoney(m: MoneyByCurrency | undefined): {
  main: [Currency, number] | undefined
  rest: [Currency, number][]
} {
  const [main, ...rest] = moneyEntries(m)
  return { main, rest }
}

/** Sign of a currency for input suffixes and chart axes: «₴», «$». */
export const CURRENCY_SIGN: Record<Currency, string> = {
  USD: '$',
  EUR: '€',
  UAH: '₴',
  PLN: 'zł',
  GBP: '£'
}

/** Sum of rows per currency (we never convert between currencies): `pick` returns [currency, amount]. */
export function sumByCurrency<T>(
  rows: readonly T[] | undefined,
  pick: (r: T) => readonly [Currency, number]
): MoneyByCurrency {
  const out: MoneyByCurrency = {}
  for (const r of rows ?? []) {
    const [c, v] = pick(r)
    out[c] = (out[c] ?? 0) + v
  }
  return out
}

/** a + b, currency by currency. */
export function addMoney(
  a: MoneyByCurrency | undefined,
  b: MoneyByCurrency | undefined
): MoneyByCurrency {
  const out: MoneyByCurrency = { ...a }
  for (const [c, v] of Object.entries(b ?? {}) as [Currency, number][]) out[c] = (out[c] ?? 0) + v
  return out
}

/** Exchange rate in the uk locale, up to 4 decimals: «41,5». */
export function fmtRate(rate: number): string {
  return rate.toLocaleString('uk-UA', { maximumFractionDigits: 4 })
}
