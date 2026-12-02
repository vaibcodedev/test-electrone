/** Limits of the simulation and small number helpers. */

import type { Currency } from '../crm'
import { r2 } from '../debts'
import { type MoneyByCurrency } from '../finance'
import { PLAN_HORIZON, type Plan } from '../plans'

/** Months simulated at most (20 years): past it a plan «doesn't close» with these numbers. */
export const HORIZON_MAX = PLAN_HORIZON

/** Months simulated at least. */
export const MIN_MONTHS = 12

/** Iterations of a halving search: enough for any sum up to 10^9 in whole units. */
export const SEARCH_STEPS = 40

/** A balance can't grow past this (a debt whose payment never covers its interest). */
export const BALANCE_CAP = 1e15

export const ceil2 = (n: number): number => Math.ceil(n * 100 - 1e-6) / 100

/** A monthly share rounded up to whole units: 200 000 over 8 months → 25 000. */
export const ceilUnit = (n: number): number => Math.ceil(n - 1e-6)

export function addTo(map: MoneyByCurrency, c: Currency, v: number): void {
  map[c] = r2((map[c] ?? 0) + v)
}

export function median(values: number[]): number {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return r2(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)
}

export const isMonthsCushion = (p: Pick<Plan, 'kind' | 'cushionMonths' | 'amount'>): boolean =>
  p.kind === 'cushion' && !!p.cushionMonths && !(p.amount && p.amount > 0)

/** Close enough for an estimate («≈»): within 0,2 % or one unit. The found side always fits, so rounding never lies. */
export const near = (lo: number, hi: number): boolean =>
  hi - lo <= Math.max(1, Math.abs(hi) * 0.002)
