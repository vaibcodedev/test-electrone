import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuestionDetail } from './question-detail'
import { QUESTION, QUESTION_NEW } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Questions/QuestionDetail',
  component: QuestionDetail,
  args: {
    question: QUESTION,
    topics: ['React', 'TypeScript', 'Node.js'],
    onClose: () => undefined
  },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="h-[640px] w-[640px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuestionDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Reviewed: Story = {}
export const NeverPracticed: Story = { args: { question: QUESTION_NEW } }
