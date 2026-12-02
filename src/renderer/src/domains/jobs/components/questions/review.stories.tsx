import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ReviewBadge } from './review-badge'
import { ReviewStats } from './review-stats'
import { NOW, QUESTION, QUESTION_NEW } from '../jobs.fixtures'

/** The review state of a question: the badge on its row and the «Повторення» block. */
const meta = {
  title: 'Domains/Jobs/Questions/Review',
  component: ReviewBadge,
  args: { question: QUESTION }
} satisfies Meta<typeof ReviewBadge>

export default meta
type Story = StoryObj<typeof meta>

export const BadgeDue: Story = {}
export const BadgeNew: Story = { args: { question: QUESTION_NEW } }
export const BadgeScheduled: Story = {
  args: { question: { ...QUESTION, dueAt: NOW + 5 * 86_400_000 } }
}
export const StatsReviewed: Story = {
  render: (args): ReactElement => (
    <div className="w-96">
      <ReviewStats question={args.question} />
    </div>
  )
}
export const StatsNew: Story = {
  render: (): ReactElement => (
    <div className="w-96">
      <ReviewStats question={QUESTION_NEW} />
    </div>
  )
}
