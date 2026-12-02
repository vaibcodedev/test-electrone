import type { Meta, StoryObj } from '@storybook/react-vite'
import { DueChip } from './due-chip'

const DAY = 86_400_000
const at = (offset: number, hour = 0): number => {
  const d = new Date(Date.now() + offset * DAY)
  d.setHours(hour, hour ? 30 : 0, 0, 0)
  return d.getTime()
}

const meta = {
  title: 'Domains/Boards/DueChip',
  component: DueChip,
  args: { dueAt: at(2), done: false }
} satisfies Meta<typeof DueChip>

export default meta
type Story = StoryObj<typeof meta>

export const Upcoming: Story = {}
export const WithTime: Story = { args: { dueAt: at(2, 15) } }
export const Overdue: Story = { args: { dueAt: at(-3) } }
export const Done: Story = { args: { dueAt: at(-3), done: true } }
