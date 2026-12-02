import type { Meta, StoryObj } from '@storybook/react-vite'
import { ANSWER } from '../ai-chat.fixtures'
import { MessageSources } from './message-sources'

const meta = {
  title: 'Domains/AiChat/MessageSources',
  component: MessageSources,
  args: { message: ANSWER }
} satisfies Meta<typeof MessageSources>

export default meta
type Story = StoryObj<typeof meta>

export const Cited: Story = {}
export const NoneCited: Story = {
  args: { message: { ...ANSWER, sources: ANSWER.sources.map((s) => ({ ...s, cited: false })) } }
}
export const NoSources: Story = { args: { message: { ...ANSWER, sources: [] } } }
