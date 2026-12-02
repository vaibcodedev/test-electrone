import { startOfWeek } from 'date-fns'
import { PALETTE } from '@shared/colors'
import type { CalendarEvent, CalendarItem } from '@shared/domain/calendar'

/** Monday of the current week: the week view shows a column per day from here. */
export const WEEK_START = startOfWeek(new Date(), { weekStartsOn: 1 })

const at = (dayOffset: number, hour = 0, minute = 0): number => {
  const d = new Date(WEEK_START)
  d.setDate(d.getDate() + dayOffset)
  d.setHours(hour, minute, 0, 0)
  return d.getTime()
}

const item = (
  key: string,
  source: CalendarItem['source'],
  title: string,
  startAt: number,
  extra?: Partial<CalendarItem>
): CalendarItem => ({
  key,
  source,
  ref: { type: source === 'event' ? 'event' : 'card', id: key },
  title,
  startAt,
  endAt: null,
  allDay: false,
  color: null,
  done: false,
  ...extra
})

/** One item of every source, so the legend lists them all. */
export const ITEMS: CalendarItem[] = [
  item('e1', 'event', 'Дзвінок із клієнтом', at(0, 10)),
  item('e2', 'event', 'Стендап команди', at(1, 9, 30), { color: PALETTE[3] }),
  item('c1', 'card', 'Здати макет', at(2), { allDay: true }),
  item('p1', 'payment', 'Оплата від «Зерна»', at(2), { allDay: true }),
  item('pr1', 'project', 'Дедлайн: сайт кав’ярні', at(3), { allDay: true }),
  item('i1', 'interview', 'Співбесіда в Acme', at(3, 15)),
  item('s1', 'subscription', 'Хостинг', at(4), { allDay: true, done: true }),
  item('f1', 'followup', 'Нагадати про себе: Олена', at(4, 11)),
  item('cr1', 'credential', 'Домен спливає', at(5), { allDay: true }),
  item('fi1', 'finance', 'Платіж за кредитом', at(6), { allDay: true }),
  item('e3', 'event', 'Відпустка', at(5), { allDay: true, endAt: at(6) }),
  ...['Планування', 'Рев’ю коду', 'Демо', 'Ретро'].map((t, i) =>
    item(`d${i}`, 'event', t, at(1, 11 + i))
  )
]

export const EVENT: CalendarEvent = {
  id: 'ev1',
  createdAt: at(-7),
  updatedAt: at(-1),
  deletedAt: null,
  tags: [],
  title: 'Рев’ю дизайну з командою',
  description: 'Пройтися по макетах головної та сторінки тарифів.',
  startAt: at(2, 14),
  endAt: at(2, 15, 30),
  allDay: false,
  remindMinutes: 15,
  recurrence: 'weekly',
  color: PALETTE[3],
  remindedFor: null,
  remind2Minutes: 1440,
  reminded2For: null,
  sourceType: null,
  sourceId: null
}
