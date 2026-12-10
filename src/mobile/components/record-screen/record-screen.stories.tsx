import type { Meta, StoryObj } from '@storybook/react-vite'
import { sampleEntry, sampleSection } from '../../model/story-samples'
import { RecordScreen } from './record-screen'

const meta = {
  title: 'Mobile/RecordScreen',
  component: RecordScreen,
  args: { section: sampleSection('ideas'), entry: sampleEntry('ideas') }
} satisfies Meta<typeof RecordScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const Checklist: Story = {
  args: { section: sampleSection('checklists'), entry: sampleEntry('checklists') }
}

export const Debt: Story = {
  args: { section: sampleSection('debts'), entry: sampleEntry('debts') }
}
