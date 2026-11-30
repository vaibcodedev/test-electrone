import type { Currency } from '@shared/domain/crm'
import type { ExpenseCategory, IncomeKind, MoneyByCurrency } from '@shared/domain/finance'

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  subscription: 'Підписки',
  connects: 'Конекти',
  software: 'Софт і сервіси',
  hardware: 'Техніка',
  phone: 'Телефон',
  internet: 'Інтернет',
  education: 'Навчання',
  taxes: 'Податки',
  bank: 'Банк і комісії',
  housing: 'Житло',
  groceries: 'Продукти',
  transport: 'Транспорт',
  health: 'Здоров’я',
  fun: 'Розваги',
  interest: 'Відсотки й комісії за боргами',
  other: 'Інше'
}

export const INCOME_KIND_LABEL: Record<IncomeKind, string> = {
  salary: 'Зарплата',
  side: 'Підробіток',
  gift: 'Подарунок',
  sale: 'Продаж',
  other: 'Інше'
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
