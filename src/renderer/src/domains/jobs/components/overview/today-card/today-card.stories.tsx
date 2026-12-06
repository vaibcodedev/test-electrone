import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TodayCard } from './today-card'
import { DAILY } from '../../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Сьогодні» on the vacancies overview: the daily habits. */
const meta = {
  title: 'Domains/Jobs/Overview/TodayCard',
  component: TodayCard,
  args: { today: DAILY },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="flex max-w-xl flex-col gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TodayCard>

export default meta
type Story = StoryObj<typeof meta>

export const Today: Story = {}
export const Pending: Story = {
  args: { today: DAILY.map((b) => ({ ...b, today: { ...b.today, expected: true, done: false } })) }
}
export const DayOff: Story = {
  args: { today: DAILY.map((b) => ({ ...b, today: { ...b.today, expected: false } })) }
}
