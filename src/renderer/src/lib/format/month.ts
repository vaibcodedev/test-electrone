import { format } from 'date-fns'
import { LOCALE, capitalize } from '@/lib/format/format'

/** "yyyy-mm" of the local month `ts` falls in. */
export function monthKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** "yyyy-mm" of the current local month. */
export function currentMonth(): string {
  return monthKey(Date.now())
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** [start, end] epoch ms of a "yyyy-mm" month (local time). */
export function monthRange(month: string): [number, number] {
  const [y, m] = month.split('-').map(Number)
  return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime() - 1]
}

/** Default date for a new record in the month: now in the current month, otherwise noon of its 1st. */
export function defaultDayIn(month: string): number {
  if (month === currentMonth()) return Date.now()
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1, 12).getTime()
}

/** «Січень» … «Грудень» — month names for selects (index 0–11). */
export const MONTH_NAMES = Array.from({ length: 12 }, (_, i) =>
  capitalize(format(new Date(2000, i, 1), 'LLLL', { locale: LOCALE }))
)

/** date-fns `LLL` cuts uk words mid-syllable («листоп», «верес»), so axis labels are fixed. */
const MONTH_SHORT = [
  'січ',
  'лют',
  'бер',
  'кві',
  'тра',
  'чер',
  'лип',
  'сер',
  'вер',
  'жов',
  'лис',
  'гру'
]

/** «Листопад 2026» */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return capitalize(format(new Date(y, m - 1, 1), 'LLLL yyyy', { locale: LOCALE }))
}

/** «листопад» — inside a phrase: «Регулярні платежі на листопад». */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return format(new Date(y, m - 1, 1), 'LLLL', { locale: LOCALE })
}

/** Locative of the months: «у грудні», «у лютому» (date-fns has only the nominative and the genitive). */
const MONTH_IN = [
  'січні',
  'лютому',
  'березні',
  'квітні',
  'травні',
  'червні',
  'липні',
  'серпні',
  'вересні',
  'жовтні',
  'листопаді',
  'грудні'
]

/**
 * «в грудні» — after a word ending in a vowel («Оплачено в грудні»); «у вересні» (no «в в»). The euphony is the
 * caller's phrase: use it after a vowel only.
 */
export function inMonth(month: string): string {
  const i = Number(month.split('-')[1]) - 1
  return `${i === 8 ? 'у' : 'в'} ${MONTH_IN[i]}`
}

/** Before the current month: its empty states say «не було», not «поки немає» / «ще немає». */
export const isPastMonth = (month: string): boolean => month < currentMonth()

/** «лис» — chart axis label. */
export function monthShort(month: string): string {
  return MONTH_SHORT[Number(month.split('-')[1]) - 1]
}
