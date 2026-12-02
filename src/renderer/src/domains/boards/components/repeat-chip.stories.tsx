import type { Meta, StoryObj } from '@storybook/react-vite'
import { RepeatChip } from './repeat-chip'

const meta = {
  title: 'Domains/Boards/RepeatChip',
  component: RepeatChip,
  args: { rule: { freq: 'daily' } }
} satisfies Meta<typeof RepeatChip>

export default meta
type Story = StoryObj<typeof meta>

export const Daily: Story = {}
export const Weekly: Story = { args: { rule: { freq: 'weekly', days: [1, 3, 5] } } }
export const Monthly: Story = { args: { rule: { freq: 'monthly', day: 31 } } }
