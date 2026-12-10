import type { Meta, StoryObj } from '@storybook/react-vite'
import { SectionScreen } from './section-screen'

const meta = {
  title: 'Mobile/SectionScreen',
  component: SectionScreen,
  args: { section: { id: 'notes', label: 'Нотатки', count: 0, groups: [] } }
} satisfies Meta<typeof SectionScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
