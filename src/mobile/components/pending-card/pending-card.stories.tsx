import type { Meta, StoryObj } from '@storybook/react-vite'
import { pendingItems } from '../../model/pending'
import { SAMPLE_EDITS, SAMPLE_OUTBOX_VIEW, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { PendingCard } from './pending-card'

const [rejected, waiting, added] = pendingItems('ideas', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW)
const edits = { entries: SAMPLE_EDITS, recent: [] }
const [editWaiting] = pendingItems('ideas', SAMPLE_SNAPSHOT, edits)
const [editRejected] = pendingItems('bookmarks', SAMPLE_SNAPSHOT, edits)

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

/** A change of a record waiting for Vault. */
export const EditWaiting: Story = { args: { item: editWaiting } }

/** A change Vault refused: the record changed on the computer since. */
export const EditRejected: Story = { args: { item: editRejected } }
