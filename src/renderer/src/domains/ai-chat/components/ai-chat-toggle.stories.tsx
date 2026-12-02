import type { Meta, StoryObj } from '@storybook/react-vite'
import { AiChatToggle } from './ai-chat-toggle'

const meta = {
  title: 'Domains/AiChat/AiChatToggle',
  component: AiChatToggle
} satisfies Meta<typeof AiChatToggle>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
