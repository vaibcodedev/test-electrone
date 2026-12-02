import type { Meta, StoryObj } from '@storybook/react-vite'
import { TodayRing } from './today-ring'

const meta = {
  title: 'Domains/English/TodayRing',
  component: TodayRing,
  args: { done: 14, total: 23 }
} satisfies Meta<typeof TodayRing>

export default meta
type Story = StoryObj<typeof meta>

export const Partial: Story = {}
export const Complete: Story = { args: { done: 20, total: 20 } }
export const NotStarted: Story = { args: { done: 0, total: 20 } }
export const NothingToDo: Story = { args: { done: 0, total: 0 } }
