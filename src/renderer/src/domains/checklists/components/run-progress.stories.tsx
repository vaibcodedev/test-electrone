import type { Meta, StoryObj } from '@storybook/react-vite'
import { ITEMS, ITEMS_ALL_DONE } from './checklists.fixtures'
import { RunProgress } from './run-progress'

const meta = {
  title: 'Domains/Checklists/RunProgress',
  component: RunProgress,
  args: { items: ITEMS }
} satisfies Meta<typeof RunProgress>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Complete: Story = { args: { items: ITEMS_ALL_DONE } }
export const NoItems: Story = { args: { items: [] } }
export const LongRun: Story = {
  args: {
    items: Array.from({ length: 30 }, (_, i) => ({ ...ITEMS[0], id: `x${i}`, done: i < 12 }))
  }
}
