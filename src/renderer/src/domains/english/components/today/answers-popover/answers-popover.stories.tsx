import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { STATS } from '../../english.fixtures'
import { AnswersPopover } from './'

const meta = {
  title: 'Domains/English/AnswersPopover',
  component: AnswersPopover,
  args: { days: STATS.days },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-end">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AnswersPopover>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoAnswers: Story = {
  args: { days: STATS.days.map((d) => ({ ...d, answers: 0, correct: 0, newWords: 0 })) }
}
