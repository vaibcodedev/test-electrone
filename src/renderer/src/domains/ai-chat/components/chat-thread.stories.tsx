import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CHAT } from '../ai-chat.fixtures'
import { ChatThread } from './chat-thread'

const meta = {
  title: 'Domains/AiChat/ChatThread',
  component: ChatThread,
  args: { chat: CHAT, hasContext: false, onStart: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-96 flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChatThread>

export default meta
type Story = StoryObj<typeof meta>

export const Conversation: Story = {}
/** A new chat: the intro with the suggested starts. */
export const Empty: Story = { args: { chat: null } }
export const EmptyWithRecord: Story = { args: { chat: null, hasContext: true } }
