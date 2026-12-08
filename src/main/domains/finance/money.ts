/** Money helpers of the finance module: sums per currency (never converted) and month ranges. */
import type { Currency } from '@shared/domain/crm'
import type { MoneyByCurrency } from '@shared/domain/finance'

export const r2 = (n: number): number => Math.round(n * 100) / 100

export function add(map: MoneyByCurrency, currency: Currency, amount: number): void {
  map[currency] = r2((map[currency] ?? 0) + amount)
}

export function plus(a: MoneyByCurrency, ...bs: MoneyByCurrency[]): MoneyByCurrency {
  const out: MoneyByCurrency = { ...a }
  for (const b of bs) for (const [c, v] of Object.entries(b)) add(out, c as Currency, v ?? 0)
  return out
}

export function minus(a: MoneyByCurrency, ...bs: MoneyByCurrency[]): MoneyByCurrency {
  const out: MoneyByCurrency = { ...a }
  for (const b of bs) for (const [c, v] of Object.entries(b)) add(out, c as Currency, -(v ?? 0))
  return out
}

/** "2026-11" → [start, end] epoch ms (local time). */
export function monthRange(month: string): [number, number] {
  const [y, m] = month.split('-').map(Number)
  return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime() - 1]
}

export function monthKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** yyyy-mm (01–12), as every month argument of the finance API. */
export { MONTH_KEY_RE as MONTH_RE } from '@shared/domain/common'
