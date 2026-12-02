import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns'
import type { CalendarItem } from '@shared/domain/calendar'
import { MonthGrid } from './month-grid'
import { groupByDay } from './month-grid-model'

const cursor = startOfMonth(new Date())
const at = (day: number, hour?: number): number =>
  new Date(cursor.getFullYear(), cursor.getMonth(), day, hour ?? 0).getTime()

const item = (
  key: string,
  title: string,
  startAt: number,
  extra?: Partial<CalendarItem>
): CalendarItem => ({
  key,
  source: 'event',
  ref: { type: 'event', id: key },
  title,
  startAt,
  endAt: null,
  allDay: false,
  color: null,
  done: false,
  ...extra
})

const ITEMS: CalendarItem[] = [
  item('1', 'Дзвінок із клієнтом', at(3, 10)),
  item('2', 'Здати макет', at(8), { source: 'card', ref: { type: 'card', id: '2' }, allDay: true }),
  item('3', 'Відпустка', at(14), { allDay: true, endAt: at(17) }),
  ...['Стендап', 'Рев’ю коду', 'Демо', 'Ретро', 'Планування'].map((t, i) =>
    item(`d${i}`, t, at(21, 9 + i))
  ),
  item('9', 'Оплата хостингу', at(25), { source: 'subscription', allDay: true, done: true })
]

const meta = {
  title: 'Common/Data/MonthGrid',
  component: MonthGrid,
  args: {
    cursor,
    from: startOfWeek(cursor, { weekStartsOn: 1 }),
    to: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
    byDay: groupByDay(ITEMS),
    onItemClick: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-225 flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MonthGrid>

export default meta
type Story = StoryObj<typeof meta>

/** Read-only, as a board's deadlines: cells don't react to clicks. */
export const ReadOnly: Story = {}

/** With `onDayClick`: hover shows «+» and a click on a day creates an event. */
export const Clickable: Story = { args: { onDayClick: () => undefined } }

export const Empty: Story = { args: { byDay: new Map() } }
