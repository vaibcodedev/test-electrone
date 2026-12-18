/**
 * «Календар» on the phone: the snapshot's next days as a list — Сьогодні, Завтра, Цього тижня, Далі — each item with
 * its time; an event of the calendar's own opens with its repeat and reminders (only words: the phone never rings),
 * another section's item (a card's deadline, an interview) says where it comes from and leads there.
 */
import { endOfWeek } from 'date-fns'
import { RECURRENCE_LABEL, REMINDERS, SECOND_REMINDERS } from '@/domains/calendar/model/event-form'
import { fmtDate, fmtDayFull, fmtDayNear } from '@/lib/format/format'
import { CALENDAR_SOURCE_LABEL } from '@shared/domain/calendar'
import type { EntityType } from '@shared/entity-types'
import type { SectionData } from '@shared/domain/phone'
import { recordHref } from '../lib/route'
import type { SectionParts } from './finance'
import { entry, facts, labelOf, markdown } from './helpers'
import { linkedRecord } from './nav'
import type { Entry, Fact, Group, Mark } from './types'

type Calendar = SectionData<'calendar'>
type Item = Calendar['items'][number]
type CalendarEvent = Calendar['events'][number]

/** The address of an event's occurrence: `ev-<event id>@<start>` («Редагувати» changes the event). */
export const EVENT_PREFIX = 'ev-'

const DAY_MS = 86_400_000
/** A snapshot whose days end this soon says so over the list. */
const ENDS_SOON_MS = 7 * DAY_MS

const dayStart = (ts: number): number => {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const time = (ts: number): string => fmtDate(ts, 'HH:mm')

/** «10:00–11:30», «10:00», «Увесь день». */
function hours(item: Pick<Item, 'startAt' | 'endAt' | 'allDay'>): string {
  if (item.allDay) return 'Увесь день'
  const sameDay = item.endAt !== null && dayStart(item.endAt) === dayStart(item.startAt)
  return sameDay && item.endAt !== item.startAt
    ? `${time(item.startAt)}–${time(item.endAt!)}`
    : time(item.startAt)
}

const reminder = (list: { value: string; label: string }[], minutes: number | null): string =>
  minutes === null
    ? ''
    : (list.find((r) => r.value === String(minutes))?.label ?? `За ${minutes} хв`)

/** An occurrence with its event's own fields (a change made here shows at once; a repeat keeps its own time). */
function withEvent(item: Item, event: CalendarEvent | undefined): Item {
  if (!event) return item
  const once = event.recurrence === 'none'
  return {
    ...item,
    title: event.title,
    ...(once ? { startAt: event.startAt, endAt: event.endAt, allDay: event.allDay } : {})
  }
}

function eventBlocks(e: CalendarEvent): Entry['blocks'] {
  return [
    ...facts([
      {
        label: 'Повторення',
        value: e.recurrence === 'none' ? '' : labelOf(RECURRENCE_LABEL, e.recurrence)
      },
      { label: 'Нагадування', value: reminder(REMINDERS, e.remindMinutes) || 'Без нагадування' },
      { label: 'Друге нагадування', value: reminder(SECOND_REMINDERS, e.remind2Minutes) }
    ]),
    ...markdown(e.description, 'Опис')
  ]
}

/** Where another section's item comes from, as a link to its record when the phone shows that section. */
function source(item: Item): Fact {
  const to = linkedRecord(item.refType as EntityType, item.refId)
  return {
    label: 'Звідки',
    value: labelOf(CALENDAR_SOURCE_LABEL, item.source),
    ...(to ? { href: recordHref(to.section, to.key) } : {})
  }
}

function itemEntry(raw: Item, events: ReadonlyMap<string, CalendarEvent>, when: string): Entry {
  const own = raw.refType === 'event' ? events.get(raw.refId) : undefined
  const item = withEvent(raw, own)
  const at = hours(item)
  const marks: Mark[] = [
    ...(item.source === 'event'
      ? []
      : [
          {
            text: labelOf(CALENDAR_SOURCE_LABEL, item.source),
            tone: 'outline' as const,
            dot: item.color ?? undefined
          }
        ]),
    ...(own && own.recurrence !== 'none'
      ? [{ text: labelOf(RECURRENCE_LABEL, own.recurrence), tone: 'outline' as const }]
      : []),
    ...(item.done ? [{ text: 'Виконано', tone: 'success' as const }] : [])
  ]
  return entry({
    key: own ? `${EVENT_PREFIX}${own.id}@${raw.startAt}` : raw.key,
    title: item.title,
    hint: when ? `${when} · ${at}` : at,
    marks,
    // No «змінено …» on the card: the day and the time are what an item of a calendar says.
    tags: own?.tags ?? [],
    blocks: [
      ...facts([
        {
          label: 'Коли',
          value: item.allDay ? fmtDayFull(item.startAt) : `${fmtDayFull(item.startAt)}, ${at}`
        },
        ...(own ? [] : [source(item)])
      ]),
      ...(own ? eventBlocks(own) : [])
    ]
  })
}

/** Today's items, tomorrow's, the rest of this week's and the later ones; nothing before today. */
export function calendarGroups(data: Calendar, now = Date.now()): SectionParts {
  const today = dayStart(now)
  const tomorrow = dayStart(today + DAY_MS * 1.5)
  const afterTomorrow = dayStart(tomorrow + DAY_MS * 1.5)
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 }).getTime()
  const events = new Map(data.events.map((e) => [e.id, e]))
  const groups: Group[] = [
    { id: 'today', title: 'Сьогодні', entries: [] },
    { id: 'tomorrow', title: 'Завтра', entries: [] },
    { id: 'week', title: 'Цього тижня', entries: [] },
    { id: 'later', title: 'Далі', entries: [] }
  ]
  for (const item of [...data.items].sort((a, b) => a.startAt - b.startAt)) {
    const ends = item.endAt ?? item.startAt
    if (ends < today && item.startAt < today) continue
    const start = Math.max(item.startAt, today)
    const [g, when] =
      start < tomorrow
        ? [0, '']
        : start < afterTomorrow
          ? [1, '']
          : start <= weekEnd
            ? [2, fmtDayNear(start)]
            : [3, fmtDayFull(start)]
    groups[g].entries.push(itemEntry(item, events, when))
  }
  const notice =
    data.to - now < ENDS_SOON_MS
      ? `Копія з комп’ютера має події до ${fmtDayFull(data.to)} — далі побачите після оновлення.`
      : undefined
  return { groups, notice }
}
