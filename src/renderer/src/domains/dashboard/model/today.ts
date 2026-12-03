import { differenceInCalendarDays } from 'date-fns'
import { plural } from '@/lib/format/format'

/** One limit of rows for the late and today's groups together. */
export const TODAY_LIMIT = 6

/** The groups of the hero tile, in order: the late ones come first. */
export const GROUPS = [
  { key: 'late', label: 'Прострочено' },
  { key: 'today', label: 'Сьогодні' }
] as const

const TASKS: [string, string, string] = ['завдання', 'завдання', 'завдань']

/** What the day holds: today's tasks; only when there are none — the late ones. */
export function headline(today: number, late: number, all: number): string {
  if (today > 0) return `${today} ${plural(today, TASKS)} на сьогодні`
  if (late > 0) return `${late} ${plural(late, TASKS)} прострочено`
  return all > 0 ? 'Усе зроблено' : 'Вільний день'
}

/** «вчора», «3 дні тому»: calendar days, so a clock change never shifts the count. */
export function daysLate(todayStart: number, dueAt: number): string {
  const n = Math.max(1, differenceInCalendarDays(todayStart, dueAt))
  return n === 1 ? 'вчора' : `${n} ${plural(n, ['день', 'дні', 'днів'])} тому`
}
