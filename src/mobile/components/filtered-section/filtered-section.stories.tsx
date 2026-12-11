import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_SNAPSHOT, sampleSection } from '../../model/story-samples'
import { FilteredSection } from './filtered-section'

const meta = {
  title: 'Mobile/FilteredSection',
  component: FilteredSection,
  args: { section: sampleSection('ideas'), sections: SAMPLE_SNAPSHOT.sections }
} satisfies Meta<typeof FilteredSection>

export default meta
type Story = StoryObj<typeof meta>

export const Ideas: Story = {}

export const Debts: Story = { args: { section: sampleSection('debts') } }
