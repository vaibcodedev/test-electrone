/** Small pieces the form descriptions share: choice lists, today, months. */
import { CURRENCIES } from '@shared/domain/crm'
import type { Draft, Option } from './types'

/** A label map as a choice list, in the map's order. */
export const optionsOf = (labels: Record<string | number, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

export const CURRENCY_OPTIONS: Option[] = CURRENCIES.map((c) => ({ value: c, label: c }))

/** The start of the day `now` falls on (a date field's value). */
export function dayOf(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** yyyy-mm of `now`, `plus` months later. */
export function monthOf(now: number, plus = 0): string {
  const d = new Date(now)
  const m = new Date(d.getFullYear(), d.getMonth() + plus, 1)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
}

/** The currency of a sum field as its unit. */
export const currencyUnit =
  (field = 'currency') =>
  (draft: Draft): string =>
    String(draft[field] ?? '')
