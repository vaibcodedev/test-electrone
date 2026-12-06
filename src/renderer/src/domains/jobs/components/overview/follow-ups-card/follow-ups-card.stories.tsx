import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FollowUpsCard } from './follow-ups-card'
import { APPLICATIONS } from '../../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Нагадати» of the vacancies overview: vacancies waiting for a follow-up. */
const meta = {
  title: 'Domains/Jobs/Overview/FollowUpsCard',
  component: FollowUpsCard,
  args: { followUps: APPLICATIONS.slice(1, 4) },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="flex max-w-xl flex-col gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FollowUpsCard>

export default meta
type Story = StoryObj<typeof meta>

export const FollowUps: Story = {}
