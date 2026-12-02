import type { Meta, StoryObj } from '@storybook/react-vite'
import { ThinkingMessage } from './thinking-message'

const meta = {
  title: 'Domains/AiChat/ThinkingMessage',
  component: ThinkingMessage,
  args: { search: false }
} satisfies Meta<typeof ThinkingMessage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Searching: Story = { args: { search: true } }
