import type { Meta, StoryObj } from '@storybook/react-vite'
import { pendingItems } from '../../model/pending'
import { SAMPLE_OUTBOX_VIEW, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { PendingCard } from './pending-card'

const [rejected, waiting, added] = pendingItems('ideas', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW)

const meta = {
  title: 'Mobile/PendingCard',
  component: PendingCard,
  args: { item: waiting }
} satisfies Meta<typeof PendingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Waiting: Story = {}

export const Rejected: Story = { args: { item: rejected } }

export const Added: Story = { args: { item: added } }
