import type { Meta, StoryObj } from '@storybook/react-vite'
import { sampleSection } from '../../model/story-samples'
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
