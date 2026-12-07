import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { addDays } from 'date-fns'
import { groupByDay } from '@/components/common/data/month-grid'
import { ITEMS, WEEK_START } from '../calendar.fixtures'
import { WeekView } from './'

const meta = {
  title: 'Domains/Calendar/WeekView',
  component: WeekView,
  args: {
    from: WEEK_START,
    to: addDays(WEEK_START, 6),
    byDay: groupByDay(ITEMS),
    onDayClick: () => undefined,
    onItemClick: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-130 w-250 flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WeekView>

export default meta
type Story = StoryObj<typeof meta>

export const Busy: Story = {}
export const EmptyWeek: Story = { args: { byDay: new Map() } }
/** Next to the AI chat at 960: a list of days instead of seven columns. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-130 w-90 flex-col">
        <Story />
      </div>
    )
  ]
}
