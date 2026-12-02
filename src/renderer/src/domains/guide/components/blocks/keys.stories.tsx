import type { Meta, StoryObj } from '@storybook/react-vite'
import { Keys } from './keys'

const meta = {
  title: 'Domains/Guide/Blocks/Keys',
  component: Keys,
  args: { keys: ['Ctrl', 'Shift', 'Space'] }
} satisfies Meta<typeof Keys>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Single: Story = { args: { keys: ['N'] } }
