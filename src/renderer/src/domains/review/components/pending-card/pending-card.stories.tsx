import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SNAPSHOT } from '../../review.fixtures'
import { PendingCard } from './'

const meta = {
  title: 'Domains/Review/PendingCard',
  component: PendingCard,
  args: { pending: SNAPSHOT.pending, className: 'col-span-5' },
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
/** A past week opened after it ended: the state on that day. */
export const AsOf: Story = { args: { asOf: new Date(2026, 10, 30).getTime() } }
export const AsOfEmpty: Story = { args: { pending: [], asOf: new Date(2026, 10, 30).getTime() } }
