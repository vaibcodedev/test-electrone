import { eventInputSchema, type CalendarEvent, type Recurrence } from '@shared/domain/calendar'
import { PALETTE } from '@shared/colors'
import { limitsOf, requiredOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(eventInputSchema)
export const REQUIRED = requiredOf(eventInputSchema)

export const REMINDERS: { value: string; label: string }[] = [
  { value: 'none', label: 'Без нагадування' },
  { value: '0', label: 'У момент початку' },
  { value: '5', label: 'За 5 хвилин' },
  { value: '15', label: 'За 15 хвилин' },
  { value: '30', label: 'За 30 хвилин' },
  { value: '60', label: 'За годину' },
  { value: '1440', label: 'За день' }
]

export const SECOND_REMINDERS: { value: string; label: string }[] = [
  { value: 'none', label: 'Без другого нагадування' },
  { value: '60', label: 'За годину' },
  { value: '180', label: 'За 3 години' },
  { value: '1440', label: 'За день' },
  { value: '2880', label: 'За 2 дні' }
]

export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  none: 'Не повторювати',
  daily: 'Щодня',
  weekly: 'Щотижня',
  monthly: 'Щомісяця',
  yearly: 'Щороку'
}

/** The palette's lime (first) is an event's default colour: it stands for `null` in the API, not a value. */
export const DEFAULT_COLOR = PALETTE[0]
export const SWATCH_NAMES = { [DEFAULT_COLOR]: 'Лаймовий (типовий)' }

export interface FormState {
  title: string
  description: string
  allDay: boolean
  startAt: number | null
  endAt: number | null
  remind: string
  remind2: string
  recurrence: Recurrence
  color: string | null
}

export function fromEvent(e: CalendarEvent): FormState {
  return {
    title: e.title,
    description: e.description,
    allDay: e.allDay,
    startAt: e.startAt,
    endAt: e.endAt,
    remind: e.remindMinutes === null ? 'none' : String(e.remindMinutes),
    remind2: e.remind2Minutes === null ? 'none' : String(e.remind2Minutes),
    recurrence: e.recurrence,
    color: e.color
  }
}

export function blank(date: Date): FormState {
  const start = new Date(date)
  // A day picked in the grid comes as midnight → 10:00. «Подія» in the header passes «now»: round up to the
  // next half hour, so the event and its «за 15 хвилин» reminder aren't already in the past.
  if (start.getHours() === 0 && start.getMinutes() === 0) start.setHours(10, 0, 0, 0)
  else start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0)
  return {
    title: '',
    description: '',
    allDay: false,
    startAt: start.getTime(),
    endAt: null,
    remind: '15',
    remind2: 'none',
    recurrence: 'none',
    color: null
  }
}

/** Switching to all-day drops the time part (midnight); switching back restores 10:00. */
export function convert(ts: number | null, toAllDay: boolean): number | null {
  if (ts === null) return null
  const d = new Date(ts)
  if (toAllDay) d.setHours(0, 0, 0, 0)
  else if (d.getHours() === 0 && d.getMinutes() === 0) d.setHours(10, 0, 0, 0)
  return d.getTime()
}
