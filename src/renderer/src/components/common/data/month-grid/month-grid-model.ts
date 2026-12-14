import {
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { CALENDAR_SOURCE_LABEL, type CalendarItem } from '@shared/domain/calendar'
import { dayKey } from '@/lib/format/format'
import type { RecordMenuDef } from '@/components/common/record-menu/model'

/** Column heads of the month grid. */
export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

/**
 * Month cell geometry (px) for the «how many lines fit» count: padding, day header, one item line, gap; `min` — the
 * lowest row (a low window scrolls the grid instead of laying the cells over each other).
 */
export const CELL = { pad: 16, header: 26, line: 19, gap: 2, min: 92 }

/** Weeks (grid rows) of the month of `day`, Monday first: 4–6, as MonthGrid lays them out. */
export function monthWeeks(day: Date): number {
  const from = startOfWeek(startOfMonth(day), { weekStartsOn: 1 })
  const to = endOfWeek(endOfMonth(day), { weekStartsOn: 1 })
  return Math.round((differenceInCalendarDays(to, from) + 1) / 7)
}

/** The right-click menu of an item in a cell (the calendar's own, or the one it provides to other domains). */
export type MonthItemMenu = RecordMenuDef<CalendarItem, { onOpen: () => void }>

/** The right-click menu of a day itself (not of an item in it): «Нова подія». */
export type MonthDayMenu = RecordMenuDef<Date, { onNew: () => void }>

/**
 * Fallback colours (chart tokens, contrast-checked). Payments, projects, subscriptions, interviews and follow-ups
 * bring their own from main (blue-violet, orange, lilac, teal), so cards take olive, not another blue.
 */
const SOURCE_COLOR: Record<CalendarItem['source'], string> = {
  event: 'var(--lime)',
  card: 'var(--chart-1)',
  payment: 'var(--chart-3)',
  project: 'var(--chart-4)',
  interview: 'var(--chart-5)',
  subscription: 'var(--chart-3)',
  followup: 'var(--muted-foreground)',
  credential: 'var(--chart-2)',
  finance: 'var(--muted-foreground)'
}

export function itemColor(item: CalendarItem): string {
  return item.color ?? SOURCE_COLOR[item.source]
}

/** Groups items by every local day they touch (multi-day events appear on each day). */
export function groupByDay(items: CalendarItem[]): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>()
  for (const item of items) {
    const start = new Date(item.startAt)
    start.setHours(0, 0, 0, 0)
    const end = item.endAt && item.endAt > item.startAt ? item.endAt : item.startAt
    for (let d = start.getTime(), i = 0; d <= end && i < 62; i++) {
      const key = dayKey(d)
      map.set(key, [...(map.get(key) ?? []), item])
      const next = new Date(d)
      next.setDate(next.getDate() + 1)
      d = next.getTime()
    }
  }
  for (const list of map.values()) {
    list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startAt - b.startAt)
  }
  return map
}

const hm = (ts: number): string => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * Time label for an item as seen on a given day. A multi-day event shows its start time on the first day,
 * "до 09:00" on the last day and nothing on the days in between (it runs all day there).
 * `short` fits a month cell, `long` is for the week view.
 */
export function timeOnDay(item: CalendarItem, day: Date): { short: string; long: string } {
  if (item.allDay) return { short: '', long: CALENDAR_SOURCE_LABEL[item.source] }
  const key = dayKey(day)
  const startsToday = dayKey(item.startAt) === key
  const end = item.endAt && item.endAt > item.startAt ? item.endAt : null
  const endsToday = end !== null && dayKey(end) === key
  if (startsToday) {
    if (end === null) return { short: hm(item.startAt), long: hm(item.startAt) }
    return endsToday
      ? { short: hm(item.startAt), long: `${hm(item.startAt)}–${hm(end)}` }
      : { short: hm(item.startAt), long: `з ${hm(item.startAt)}` }
  }
  if (endsToday) return { short: `до ${hm(end)}`, long: `до ${hm(end)}` }
  return { short: '', long: 'увесь день' }
}

/**
 * A title without the kind it starts with («Подія: Демо» → «Демо», «Дедлайн: Сайт» → «Сайт»): a narrow chip has
 * room for a few letters, and the bar's colour says the kind already. The title itself when it has no such start.
 */
export function withoutKind(title: string): string {
  const rest = title.replace(/^[\p{L}\s'’-]{2,16}:\s+/u, '')
  return rest || title
}
