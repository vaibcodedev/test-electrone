/**
 * When a regular income is expected: monthly on a day, weekly on a weekday (every N weeks), or every day. Each
 * occurrence has a stable key — the month (yyyy-mm) for a monthly one, the scheduled day (yyyy-mm-dd) otherwise — and
 * «Отримано» stores one income per regular income and key, whatever date the person gives the record later.
 *
 * Days are stepped by the calendar (local dates at noon, day numbers from Date.UTC of the date's parts), never by
 * adding 24 h: a week with a DST change still lands on the same weekday.
 */

export const REGULAR_PERIODS = ['month', 'week', 'day'] as const

export type RegularPeriod = (typeof REGULAR_PERIODS)[number]

export const REGULAR_PERIOD_LABEL: Record<RegularPeriod, string> = {
  month: 'Щомісяця',
  week: 'Щотижня',
  day: 'Щодня'
}

/** Monday first, as the week is read here; `value` is Date.getDay(). */
export const WEEKDAYS: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Понеділок' },
  { value: 2, label: 'Вівторок' },
  { value: 3, label: 'Середа' },
  { value: 4, label: 'Четвер' },
  { value: 5, label: 'Пʼятниця' },
  { value: 6, label: 'Субота' },
  { value: 0, label: 'Неділя' }
]

/** «Раз на N тижнів»: 1 — every week. */
export const MAX_EVERY_WEEKS = 4

export interface RegularSchedule {
  period: RegularPeriod
  /** Day of month (month): 1–31, clamped to the month's length. */
  day: number
  /** Date.getDay() (week). */
  weekday: number
  /** Every N weeks (week); counted from the first `weekday` on or after the start (or the creation day). */
  everyWeeks: number
  /** Mon–Fri only (day). */
  weekdaysOnly: boolean
  /** Expected from this day on; null — always. */
  startedAt: number | null
  createdAt: number
}

export interface RegularOccurrence {
  /** yyyy-mm (month) or yyyy-mm-dd (week, day). */
  key: string
  /** Noon of the day it is expected. */
  dueAt: number
}

const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const DAY_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
/** A key as the API takes it: a month (01–12) or a day. */
export const OCCURRENCE_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/

const pad = (n: number): string => String(n).padStart(2, '0')

/** Whole calendar days since 1970-01-01 of a local date: the same number all day long, whatever the DST. */
const dayNumber = (y: number, m0: number, d: number): number =>
  Math.round(Date.UTC(y, m0, d) / 86_400_000)

const localDayNumber = (ts: number): number => {
  const d = new Date(ts)
  return dayNumber(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Noon of the day a monthly item falls on in `month` (yyyy-mm), clamped to the month's length. */
export function dueInMonth(month: string, day: number): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, Math.min(day, new Date(y, m, 0).getDate()), 12).getTime()
}

/** The day number of the first `weekday` on or after `ts`'s day. */
function firstWeekdayFrom(ts: number, weekday: number): number {
  const d = new Date(ts)
  return localDayNumber(ts) + ((weekday - d.getDay() + 7) % 7)
}

/**
 * Every occurrence of the schedule in `month` (yyyy-mm), oldest first, none before the start day. Whether the income is
 * switched on is the caller's business: a switched-off one expects nothing, but its received records stay.
 */
export function regularOccurrences(s: RegularSchedule, month: string): RegularOccurrence[] {
  const from = s.startedAt === null ? null : localDayNumber(s.startedAt)
  if (s.period === 'month') {
    const dueAt = dueInMonth(month, s.day)
    return from !== null && localDayNumber(dueAt) < from ? [] : [{ key: month, dueAt }]
  }
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const step = 7 * Math.max(1, Math.min(MAX_EVERY_WEEKS, Math.trunc(s.everyWeeks)))
  const anchor =
    s.period === 'week' && step > 7 ? firstWeekdayFrom(s.startedAt ?? s.createdAt, s.weekday) : null
  const out: RegularOccurrence[] = []
  for (let d = 1; d <= days; d++) {
    const n = dayNumber(y, m - 1, d)
    if (from !== null && n < from) continue
    const at = new Date(y, m - 1, d, 12)
    const wd = at.getDay()
    if (s.period === 'day') {
      if (s.weekdaysOnly && (wd === 0 || wd === 6)) continue
    } else {
      if (wd !== s.weekday) continue
      if (anchor !== null && (((n - anchor) % step) + step) % step !== 0) continue
    }
    out.push({ key: `${month}-${pad(d)}`, dueAt: at.getTime() })
  }
  return out
}

/** The month an occurrence key belongs to. */
export const occurrenceMonth = (key: string): string => key.slice(0, 7)

/** When an occurrence (maybe one the schedule no longer has) is expected: its day, or `day` of its month. */
export function occurrenceDue(key: string, day: number): number {
  if (MONTH_KEY_RE.test(key)) return dueInMonth(key, day)
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getTime()
}

/** Is `key` an occurrence the schedule has (a monthly one takes any month, as before; others — their days only). */
export function isOccurrence(s: RegularSchedule, key: string): boolean {
  if (s.period === 'month') return MONTH_KEY_RE.test(key)
  if (!DAY_KEY_RE.test(key)) return false
  return regularOccurrences(s, occurrenceMonth(key)).some((o) => o.key === key)
}

/** An average month of the income (a weekly one ≈ 4,35 times, a daily one ≈ 30,4 or ≈ 21,7 on weekdays), rounded. */
export function monthlyAverage(s: RegularSchedule, amount: number): number {
  const perMonth =
    s.period === 'month'
      ? 1
      : s.period === 'week'
        ? 365.25 / 7 / 12 / Math.max(1, s.everyWeeks)
        : (365.25 / 12) * (s.weekdaysOnly ? 5 / 7 : 1)
  return Math.round(amount * perMonth * 100) / 100
}

/** How often, for a row: «щомісяця», «щотижня», «раз на 2 тижні», «щодня», «по буднях». */
export function scheduleLabel(
  s: Pick<RegularSchedule, 'period' | 'everyWeeks' | 'weekdaysOnly'>
): string {
  if (s.period === 'month') return 'щомісяця'
  if (s.period === 'day') return s.weekdaysOnly ? 'по буднях' : 'щодня'
  return s.everyWeeks > 1 ? `раз на ${s.everyWeeks} тижні` : 'щотижня'
}
