import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressTile } from './progress-tile'

const meta = {
  title: 'Mobile/ProgressTile',
  component: ProgressTile,
  args: {
    progress: {
      done: 4,
      total: 10,
      states: [true, true, true, false, false, true, false, false, false, false]
    }
  }
} satisfies Meta<typeof ProgressTile>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const Long: Story = { args: { progress: { done: 7, total: 24 } } }
