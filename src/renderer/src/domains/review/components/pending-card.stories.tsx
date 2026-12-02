import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SNAPSHOT } from '../review.fixtures'
import { PendingCard } from './pending-card'

const meta = {
  title: 'Domains/Review/PendingCard',
  component: PendingCard,
  args: { pending: SNAPSHOT.pending },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PendingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { pending: [] } }
