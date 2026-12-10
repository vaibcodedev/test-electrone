import { fmtDate, fmtDayFull, fmtMoney } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import type { MoneyByCurrency } from '@shared/domain/finance'
import type { Block, Entry, Fact } from './types'

export const labelOf = (map: object, value: string): string =>
  (map as Record<string, string | undefined>)[value] ?? value

export const sums = (m: Record<string, number>): string =>
  moneyEntries(m as MoneyByCurrency)
    .map(([currency, amount]) => fmtMoney(amount, currency))
    .join(' · ')

export const sum = (amount: number, currency: string): string => fmtMoney(amount, currency)

export const day = (ts: number | null): string => fmtDayFull(ts)

/** «Грудень 2026» — a month on its own (yyyy-mm, a longer date is cut to its month). */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const name = fmtDate(new Date(y, m - 1, 1).getTime(), 'LLLL yyyy')
  return name.charAt(0).toLocaleUpperCase('uk') + name.slice(1)
}

/** A web address as a link; other text stays text. */
export const webHref = (url: string): string | undefined =>
  /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined

export const link = (label: string, url: string): Fact => ({
  label,
  value: url,
  href: webHref(url)
})

/** Rows without a value are not shown; a block without rows disappears. */
export function facts(rows: Fact[], label?: string): Block[] {
  const filled = rows.filter((r) => r.value !== '')
  return filled.length ? [{ type: 'facts', label, rows: filled }] : []
}

export const markdown = (text: string, label?: string, copy?: boolean): Block[] =>
  text.trim() ? [{ type: 'markdown', label, text, copy }] : []

export const code = (text: string, label?: string): Block[] =>
  text.trim() ? [{ type: 'code', label, text }] : []

function strings(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, out)
}

/** Search covers every text of what is shown for the record, its title, hint and tags. */
export function entry(e: Omit<Entry, 'search' | 'tags'> & { tags?: string[] }): Entry {
  const out: string[] = []
  strings([e.title, e.hint, e.tags, e.blocks], out)
  return { ...e, tags: e.tags ?? [], search: out.join('\n').toLocaleLowerCase('uk') }
}
