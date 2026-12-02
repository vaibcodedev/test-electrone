import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { STATUS } from '../ai-chat.fixtures'
import AiChatPanel from './chat-panel'

const meta = {
  title: 'Domains/AiChat/ChatPanel',
  component: AiChatPanel,
  args: { onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-170 w-96 rounded-2xl border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AiChatPanel>

export default meta
type Story = StoryObj<typeof meta>

/** A configured provider and a new chat: header, intro with starts, composer. */
export const Ready: Story = { decorators: [seeded([[['ai', 'status', null], STATUS]])] }
export const NotConfigured: Story = {
  decorators: [
    seeded([
      [['ai', 'status', null], { ...STATUS, ready: false, missing: 'Додайте ключ у налаштуваннях' }]
    ])
  ]
}
