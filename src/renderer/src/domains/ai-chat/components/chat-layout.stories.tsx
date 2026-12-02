import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatLayout } from './chat-layout'

const meta = {
  title: 'Domains/AiChat/ChatLayout',
  component: ChatLayout,
  args: { children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="h-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChatLayout>

export default meta
type Story = StoryObj<typeof meta>

/** The chat is closed: the page takes the whole area (the panel opens with Ctrl+J). */
export const Closed: Story = {
  args: { children: <div className="p-6 text-body">Вміст сторінки</div> }
}
