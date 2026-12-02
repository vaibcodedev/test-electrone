import type { Meta, StoryObj } from '@storybook/react-vite'
import { TabLabel } from './tab-label'

const meta = {
  title: 'Domains/Checklists/TabLabel',
  component: TabLabel,
  args: { label: 'Шаблони', count: 4 }
} satisfies Meta<typeof TabLabel>

export default meta
type Story = StoryObj<typeof meta>

export const WithCount: Story = {}
export const WithoutCount: Story = { args: { count: undefined } }
