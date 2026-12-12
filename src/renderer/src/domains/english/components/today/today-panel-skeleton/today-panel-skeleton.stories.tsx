import type { Meta, StoryObj } from '@storybook/react-vite'
import { TodayPanelSkeleton } from './today-panel-skeleton'

const meta = {
  title: 'Domains/English/TodayPanelSkeleton',
  component: TodayPanelSkeleton
} satisfies Meta<typeof TodayPanelSkeleton>

export default meta
type Story = StoryObj<typeof meta>

/** The row of «Сьогодні» while the stats load. */
export const Loading: Story = {}
