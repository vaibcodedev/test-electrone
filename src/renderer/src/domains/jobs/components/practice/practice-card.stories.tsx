import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PracticeCard } from './practice-card'
import { QUESTION } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Practice/PracticeCard',
  component: PracticeCard,
  args: {
    question: QUESTION,
    revealed: false,
    onReveal: () => undefined,
    grading: false,
    onGrade: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-center p-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PracticeCard>

export default meta
type Story = StoryObj<typeof meta>

export const Hidden: Story = {}
export const Revealed: Story = { args: { revealed: true } }
export const Grading: Story = { args: { revealed: true, grading: true } }
export const NoAnswer: Story = {
  args: { revealed: true, question: { ...QUESTION, answer: '' } }
}
