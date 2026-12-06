import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ReviewStats } from './review-stats'
import { QUESTION, QUESTION_NEW } from '../../jobs.fixtures'

/** The «Повторення» block of a question. */
const meta = {
  title: 'Domains/Jobs/Questions/ReviewStats',
  component: ReviewStats,
  args: { question: QUESTION },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ReviewStats>

export default meta
type Story = StoryObj<typeof meta>

export const Reviewed: Story = {}
export const New: Story = { args: { question: QUESTION_NEW } }
