import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { UpcomingCard } from './upcoming-card'
import { STAGE_ROWS } from '../../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Найближчі етапи» of the vacancies overview. */
const meta = {
  title: 'Domains/Jobs/Overview/UpcomingCard',
  component: UpcomingCard,
  args: { upcoming: STAGE_ROWS },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="flex max-w-xl flex-col gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UpcomingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Upcoming: Story = {}
export const Empty: Story = { args: { upcoming: [] } }
