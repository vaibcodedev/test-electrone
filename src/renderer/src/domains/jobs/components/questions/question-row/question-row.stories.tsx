import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuestionRow } from './question-row'
import { NOW, QUESTION, QUESTION_NEW } from '../../jobs.fixtures'

/** A question in the bank's list (the page beside an open question). */
const meta = {
  title: 'Domains/Jobs/Questions/QuestionRow',
  component: QuestionRow,
  args: {
    question: QUESTION,
    active: false,
    now: NOW,
    showCategory: true,
    onOpen: () => undefined
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuestionRow>

export default meta
type Story = StoryObj<typeof meta>

export const Due: Story = {}
export const Active: Story = { args: { active: true } }
export const NoAnswer: Story = { args: { question: QUESTION_NEW } }
export const InCategory: Story = { args: { showCategory: false } }
