import type { Meta, StoryObj } from '@storybook/react-vite'
import { ReviewBadge } from './review-badge'
import { NOW, QUESTION, QUESTION_NEW } from '../../jobs.fixtures'

/** The review state of a question on its row. */
const meta = {
  title: 'Domains/Jobs/Questions/ReviewBadge',
  component: ReviewBadge,
  args: { question: QUESTION }
} satisfies Meta<typeof ReviewBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Due: Story = {}
export const New: Story = { args: { question: QUESTION_NEW } }
export const Scheduled: Story = {
  args: { question: { ...QUESTION, dueAt: NOW + 5 * 86_400_000 } }
}
