import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SNAPSHOT } from '../review.fixtures'
import { UpcomingCard } from './upcoming-card'

const meta = {
  title: 'Domains/Review/UpcomingCard',
  component: UpcomingCard,
  args: { upcoming: SNAPSHOT.upcoming },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UpcomingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { upcoming: [] } }
