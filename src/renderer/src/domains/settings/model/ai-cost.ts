import { format } from 'date-fns'
import type { AiMonthUsage, AiPriceStatus } from '@shared/domain/ai'
import { capitalize, fmtNumber, LOCALE, plural } from '@/lib/format/format'

const REQUESTS: [string, string, string] = ['запит', 'запити', 'запитів']
const TOKENS: [string, string, string] = ['токен', 'токени', 'токенів']

/** Dollars of the approximate cost: «$0,42», «< $0,01», «$0». */
export function fmtUsd(n: number): string {
  if (n <= 0) return '$0'
  if (n < 0.01) return '< $0,01'
  return `$${n.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** A price per 1M tokens: «$0,1», «$2,5». */
export const fmtPrice = (n: number): string =>
  `$${n.toLocaleString('uk-UA', { maximumFractionDigits: 4 })}`

/** «Листопад» of `2026-11`. */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return capitalize(format(new Date(y, m - 1, 1), 'LLLL', { locale: LOCALE }))
}

const requests = (n: number): string => `${fmtNumber(n)} ${plural(n, REQUESTS)}`

/** «≈ $0,42 · 12 400 токенів вхід / 3 100 вихід · 85 запитів» (no sum while nothing had a price). */
export function monthSummary(m: AiMonthUsage, free: boolean): string {
  if (!m.requests) return 'запитів ще не було'
  const cost = m.priced
    ? free && !m.unpriced && !m.cost
      ? 'безкоштовно'
      : `≈ ${fmtUsd(m.cost)}`
    : null
  const tokens = `${fmtNumber(m.inputTokens)} ${plural(m.inputTokens, TOKENS)} вхід / ${fmtNumber(m.outputTokens)} вихід`
  return [cost, tokens, requests(m.requests)].filter(Boolean).join(' · ')
}

/** Under the month: that it is approximate, what was not counted, what was estimated; the previous month. */
export function monthNotes(
  m: AiMonthUsage,
  previous: AiMonthUsage | null,
  price: AiPriceStatus
): string[] {
  const notes = ['Приблизно: токени × ціна за 1M, рахунок сервісу може відрізнятися']
  if (m.requests && !m.priced && !price.free)
    notes.push('Вартість не рахується — вкажіть ціну за 1M токенів')
  else if (m.unpriced) notes.push(`${requests(m.unpriced)} без ціни не враховано`)
  if (m.estimated)
    notes.push(
      `Оцінка: для ${fmtNumber(m.estimated)} ${plural(m.estimated, ['запиту', 'запитів', 'запитів'])} сервіс не повідомив токени — пораховано за довжиною тексту`
    )
  if (previous) notes.push(`${monthName(previous.month)}: ${monthSummary(previous, price.free)}`)
  return notes
}

/** Under «Ціна за 1M токенів»: where the numbers come from. */
export function priceHint(price: AiPriceStatus): string {
  if (price.custom)
    return price.typical
      ? `Ваша ціна. Типова — ${fmtPrice(price.typical.input)} / ${fmtPrice(price.typical.output)} (${price.typical.note})`
      : 'Ваша ціна. Порожнє поле — ця частина не рахується'
  if (price.typical) return `Типова: ${price.typical.note}`
  return 'Vault не знає ціни цієї моделі — впишіть її зі сторінки цін сервісу; порожньо — вартість не рахується'
}
