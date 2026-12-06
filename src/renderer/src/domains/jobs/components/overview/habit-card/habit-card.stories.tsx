import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HabitCard } from './habit-card'
import { DAILY } from '../../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** The habit heatmap of the vacancies overview. */
const meta = {
  title: 'Domains/Jobs/Overview/HabitCard',
  component: HabitCard,
  args: { today: DAILY },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="flex max-w-xl flex-col gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof HabitCard>

export default meta
type Story = StoryObj<typeof meta>

export const Habit: Story = {}
