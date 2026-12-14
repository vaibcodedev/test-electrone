/**
 * Texts of sums in the base currency (shared/domain/finance/convert.ts): the rate, the breakdown by currency under a
 * number, the amounts still without a rate. Never hides that a converted sum is approximate.
 */
import type { Currency } from '@shared/domain/crm'
import { BaseTally, type BaseMoney, type RowInBase } from '@shared/domain/finance'
import { fmtDate, fmtMoney, fmtMoneyShort } from './format'
import { CURRENCY_SIGN, fmtRate, moneyEntries } from './money'

const sign = (c: string): string => (CURRENCY_SIGN as Record<string, string>)[c] ?? c

/** «41,5 ₴/$»: 1 unit of `currency` in `base`. */
export function rateText(rate: number, currency: string, base: string): string {
  return `${fmtRate(rate)} ${sign(base)}/${sign(currency)}`
}

/** yyyy-mm-dd → «12 грудня». */
export function dayText(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return fmtDate(new Date(y, m - 1, d).getTime(), 'd MMMM')
}

/** «+ 5 $ без курсу» under a number: amounts whose rate is not known yet (null — none). */
export function pendingLine(money: BaseMoney | undefined): string | null {
  const list = moneyEntries(money?.pending)
  if (!list.length) return null
  const text = list.map(([c, v]) => fmtMoneyShort(v, c)).join(' · ')
  return list.every(([, v]) => v > 0) ? `+ ${text} без курсу` : `${text} без курсу`
}

/**
 * The lines of a tooltip under a sum in the base: what each currency brought and what it is in the base (with the
 * average rate of its days), then what still waits for its rate. Empty — everything is in the base already.
 */
export function breakdownLines(money: BaseMoney): string[] {
  const foreign = money.parts.some((p) => p.currency !== money.base)
  const waits = moneyEntries(money.pending)
  if (!foreign && !waits.length) return []
  const lines = ['З них:']
  for (const p of money.parts)
    lines.push(
      p.currency === money.base
        ? fmtMoney(p.amount, p.currency)
        : `${fmtMoney(p.amount, p.currency)} ≈ ${fmtMoney(p.inBase, money.base)}` +
            (p.amount
              ? ` (${rateText(Math.abs(p.inBase / p.amount), p.currency, money.base)})`
              : '')
    )
  if (foreign) lines.push('Кожна сума — за курсом на день операції.')
  if (waits.length)
    lines.push(
      `Ще ${waits.map(([c, v]) => fmtMoney(v, c)).join(', ')} — курс уточнюється, тому в суму не входить. ` +
        'Vault підтягне курс НБУ на дату операції, щойно буде зв’язок.'
    )
  return lines
}

/**
 * A foreign record in the base: «≈ 207,50 ₴ за курсом на 12 грудня: 41,5 ₴/$», or that its rate is still coming.
 * null — the record is in the base itself.
 */
export function rowBaseText(row: RowInBase | undefined, currency: Currency): string | null {
  if (!row) return null
  if (row.amount === null || row.rate === null)
    return `Курс на ${dayText(row.day)} уточнюється — суму в ${sign(row.base)} буде пораховано, щойно Vault його отримає`
  return `≈ ${fmtMoney(row.amount, row.base)} за курсом на ${dayText(row.day)}: ${rateText(row.rate, currency, row.base)}`
}

/** «у гривнях»: what a sum in the base currency is counted in, inside a sentence. */
export const IN_CURRENCY: Record<Currency, string> = {
  UAH: 'у гривнях',
  USD: 'у доларах',
  EUR: 'в євро',
  PLN: 'у злотих',
  GBP: 'у фунтах'
}

/**
 * The sum of a list's records in the base currency (the «Разом» line): each at the rate main counted it with
 * (`inBase`); a record without `inBase` is in the base itself. null — an empty list.
 */
export function rowsInBase(
  rows: readonly { amount: number; currency: Currency; inBase?: RowInBase }[] | undefined
): BaseMoney | null {
  if (!rows?.length) return null
  const base = rows.find((r) => r.inBase)?.inBase?.base ?? rows[0].currency
  const tally = new BaseTally(base)
  for (const r of rows)
    tally.add(r.amount, r.currency, r.currency === base ? 1 : (r.inBase?.rate ?? null))
  return tally.money()
}
