import { fmtDate, fmtDayFull, fmtMoney, mdPreview, plural } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import type { MoneyByCurrency } from '@shared/domain/finance'
import type { Block, Entry, Fact, Mark, Tone } from './types'

export const labelOf = (map: object, value: string): string =>
  (map as Record<string, string | undefined>)[value] ?? value

/** A badge from a label map and a tone map; an unknown value is shown as is, neutral. */
export const markOf = (labels: object, tones: object, value: string): Mark => ({
  text: labelOf(labels, value),
  tone: (tones as Record<string, Tone | undefined>)[value] ?? 'soft'
})

export const sums = (m: Record<string, number>): string =>
  moneyEntries(m as MoneyByCurrency)
    .map(([currency, amount]) => fmtMoney(amount, currency))
    .join(' · ')

export const sum = (amount: number, currency: string): string => fmtMoney(amount, currency)

/**
 * A sum for a tile half the phone wide: whole units from 1 000 and on whole sums («25 000 грн», «300,50 USD»), never
 * shortened to «тис.» (the phone has no tooltip with the exact sum); the line may break before the currency only.
 */
export function tileSum(amount: number, currency: string): string {
  const whole = Math.abs(amount) >= 1000 || Number.isInteger(amount)
  let out: string
  try {
    out = new Intl.NumberFormat('uk-UA', {
      style: 'currency',
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2
    }).format(amount)
  } catch {
    out = fmtMoney(amount, currency)
  }
  return out.replace(/[\u00a0\u202f](\D+)$/, ' $1')
}

/** Several currencies in a tile: one per line there (FigureTiles splits at « · »). */
export const tileSums = (m: Record<string, number>): string =>
  moneyEntries(m as MoneyByCurrency)
    .map(([currency, amount]) => tileSum(amount, currency))
    .join(' · ')

export const day = (ts: number | null): string => fmtDayFull(ts)

/** On a card whose numbers count entries made on the phone that Vault hasn't sent back yet (pending-money.ts). */
export const PHONE_MARK: Mark = { text: 'З телефона', tone: 'info' }

const ENTRIES: [string, string, string] = ['записом', 'записами', 'записами']

/**
 * Under a number with the phone's entries in it: «Разом із 2 записами з телефона»; `changed` — something it can't
 * count yet waits for Vault. Nothing from the phone — undefined.
 */
export function fromPhone(count: number, changed = false, forms = ENTRIES): string | undefined {
  const parts = [
    ...(count > 0 ? [`Разом із ${count} ${plural(count, forms)} з телефона`] : []),
    ...(changed
      ? [count > 0 ? 'інші зміни — після Vault' : 'Зміни з телефона врахуються після Vault']
      : [])
  ]
  return parts.length ? parts.join('; ') : undefined
}

/** «Грудень 2026» — a month on its own (yyyy-mm, a longer date is cut to its month). */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const name = fmtDate(new Date(y, m - 1, 1).getTime(), 'LLLL yyyy')
  return name.charAt(0).toLocaleUpperCase('uk') + name.slice(1)
}

/** One line of markdown as plain text for a card (no raw `**` or `#`). */
export const preview = (md: string): string => mdPreview(md)

/** «серпня 2027» — a month after «до» (yyyy-mm). */
export function monthOf(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return fmtDate(new Date(y, m - 1, 1).getTime(), 'MMMM yyyy')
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

export const code = (text: string, label: string, lang: string): Block[] =>
  text.trim() ? [{ type: 'code', label, text, lang }] : []

export const plain = (text: string, label?: string): Block[] =>
  text.trim() ? [{ type: 'text', label, text }] : []

/** A plain-text field Vault edits as a text box (not Markdown): its line breaks, no copy button. */
export const prose = (text: string, label?: string): Block[] =>
  text.trim() ? [{ type: 'text', label, text, copy: false }] : []

function strings(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, out)
}

/** Search covers every text of what is shown for the record: title, hint, badges, tags and blocks. */
export function entry(e: Omit<Entry, 'search' | 'tags'> & { tags?: string[] }): Entry {
  const out: string[] = []
  strings([e.title, e.hint, e.aside, e.marks, e.tags, e.figures, e.blocks], out)
  return { ...e, tags: e.tags ?? [], search: out.join('\n').toLocaleLowerCase('uk') }
}
