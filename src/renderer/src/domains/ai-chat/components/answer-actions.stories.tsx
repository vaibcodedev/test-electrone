import type { Meta, StoryObj } from '@storybook/react-vite'
import { ANSWER } from '../ai-chat.fixtures'
import { AnswerActions } from './answer-actions'

const meta = {
  title: 'Domains/AiChat/AnswerActions',
  component: AnswerActions,
  args: { message: ANSWER }
} satisfies Meta<typeof AnswerActions>

export default meta
type Story = StoryObj<typeof meta>

/** Without a retry the buttons appear on hover or focus. */
export const Default: Story = {}
/** The last answer: «Повторити відповідь» is always shown. */
export const WithRetry: Story = { args: { onRetry: () => undefined } }
