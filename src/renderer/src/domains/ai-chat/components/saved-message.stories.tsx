import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ANSWER, ANSWER_WITH_ACTIONS, QUESTION, QUESTION_WITH_CONTEXT } from '../ai-chat.fixtures'
import { SavedMessage } from './saved-message'

const meta = {
  title: 'Domains/AiChat/SavedMessage',
  component: SavedMessage,
  args: { message: ANSWER, chatId: 'chat1' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SavedMessage>

export default meta
type Story = StoryObj<typeof meta>

export const UserQuestion: Story = { args: { message: QUESTION } }
export const UserWithContext: Story = { args: { message: QUESTION_WITH_CONTEXT } }
export const AssistantAnswer: Story = {}
/** The last answer carries «Повторити відповідь». */
export const LastAnswer: Story = { args: { onRetry: () => undefined } }
export const WithActions: Story = { args: { message: ANSWER_WITH_ACTIONS } }
