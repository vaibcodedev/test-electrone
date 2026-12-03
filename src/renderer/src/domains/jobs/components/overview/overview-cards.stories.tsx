import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FollowUpsCard } from './follow-ups-card'
import { HabitCard } from './habit-card'
import { TodayCard } from './today-card'
import { UpcomingCard } from './upcoming-card'
import { APPLICATIONS, DAILY, STAGE_ROWS } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** The cards of the vacancies overview: today, habit heatmap, upcoming stages, follow-ups. */
const meta = {
  title: 'Domains/Jobs/Overview/Cards',
  component: TodayCard,
  args: { today: DAILY },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="grid max-w-5xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TodayCard>

export default meta
type Story = StoryObj<typeof meta>

export const Today: Story = {}
export const TodayPending: Story = {
  args: { today: DAILY.map((b) => ({ ...b, today: { ...b.today, expected: true, done: false } })) }
}
export const TodayDayOff: Story = {
  args: { today: DAILY.map((b) => ({ ...b, today: { ...b.today, expected: false } })) }
}
export const Habit: Story = {
  render: (args): ReactElement => <HabitCard today={args.today} />
}
export const Upcoming: Story = {
  render: (): ReactElement => <UpcomingCard upcoming={STAGE_ROWS} />
}
export const UpcomingEmpty: Story = {
  render: (): ReactElement => <UpcomingCard upcoming={[]} />
}
export const FollowUps: Story = {
  render: (): ReactElement => <FollowUpsCard followUps={APPLICATIONS.slice(1, 4)} />
}
