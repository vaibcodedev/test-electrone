import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatIntro } from './chat-intro'

const meta = {
  title: 'Domains/AiChat/ChatIntro',
  component: ChatIntro,
  args: { hasContext: false, onStart: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChatIntro>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** A record is open: the starts are about it. */
export const WithRecord: Story = { args: { hasContext: true } }
