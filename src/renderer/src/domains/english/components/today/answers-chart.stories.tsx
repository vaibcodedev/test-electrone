import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { STATS } from '../english.fixtures'
import { AnswersChart } from './answers-chart'

const meta = {
  title: 'Domains/English/AnswersChart',
  component: AnswersChart,
  args: { data: STATS.days.slice(-7) },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AnswersChart>

export default meta
type Story = StoryObj<typeof meta>

export const Week: Story = {}
export const Month: Story = { args: { data: STATS.days } }
export const NoAnswers: Story = {
  args: { data: STATS.days.map((d) => ({ ...d, answers: 0, correct: 0, newWords: 0 })) }
}
