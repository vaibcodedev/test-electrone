import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { STATUS } from '../ai-chat.fixtures'
import { ChatHeader } from './chat-header'

const meta = {
  title: 'Domains/AiChat/ChatHeader',
  component: ChatHeader,
  args: { title: 'Клієнти цього тижня', status: STATUS, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChatHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {}
export const LongTitle: Story = {
  args: { title: 'Дуже довга назва чату, яка не вміщується в заголовок панелі' }
}
export const NotConfigured: Story = {
  args: { status: { ...STATUS, ready: false, missing: 'Додайте ключ у налаштуваннях' } }
}
export const Loading: Story = { args: { status: undefined } }
