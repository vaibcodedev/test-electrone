import type { Meta, StoryObj } from '@storybook/react-vite'
import { pendingItems } from '../../model/pending'
import { sampleSection, SAMPLE_OUTBOX_VIEW, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { SectionScreen } from './section-screen'

const meta = {
  title: 'Mobile/SectionScreen',
  component: SectionScreen,
  args: { section: sampleSection('debts') }
} satisfies Meta<typeof SectionScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Debts: Story = {}

export const Empty: Story = {
  args: { section: { id: 'notes', label: 'Нотатки', count: 0, groups: [] } }
}

export const AddedOnPhone: Story = {
  args: {
    section: sampleSection('ideas'),
    canAdd: true,
    pending: pendingItems('ideas', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW),
    outbox: { problem: 'offline', notice: null }
  }
}

export const RunStartedOnPhone: Story = {
  args: {
    section: sampleSection('checklists'),
    canAdd: true,
    pending: pendingItems('checklists', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW)
  }
}
