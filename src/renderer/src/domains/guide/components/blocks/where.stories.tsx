import type { Meta, StoryObj } from '@storybook/react-vite'
import { Where } from './where'

const meta = {
  title: 'Domains/Guide/Blocks/Where',
  component: Where,
  args: { children: 'Налаштування › Резервні копії' }
} satisfies Meta<typeof Where>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
