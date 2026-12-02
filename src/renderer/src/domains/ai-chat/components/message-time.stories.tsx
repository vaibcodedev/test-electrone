import type { Meta, StoryObj } from '@storybook/react-vite'
import { T0 } from '@/lib/storybook/seed-queries'
import { MessageTime } from './message-time'

const meta = {
  title: 'Domains/AiChat/MessageTime',
  component: MessageTime,
  args: { at: T0 }
} satisfies Meta<typeof MessageTime>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
