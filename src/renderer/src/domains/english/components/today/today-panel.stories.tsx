import type { Meta, StoryObj } from '@storybook/react-vite'
import { STATS } from '../english.fixtures'
import { TodayPanel } from './today-panel'

const meta = {
  title: 'Domains/English/TodayPanel',
  component: TodayPanel,
  args: { stats: STATS }
} satisfies Meta<typeof TodayPanel>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const GoalDone: Story = {
  args: {
    stats: {
      ...STATS,
      due: 0,
      today: { ...STATS.today, newDone: 10, newLeft: 0, reviewsLeft: 0, reviewsWaiting: true }
    }
  }
}
export const NewDictionary: Story = {
  args: {
    stats: {
      ...STATS,
      total: 3,
      due: 3,
      streakDays: 0,
      byStage: { new: 3, learning: 0, review: 0, mastered: 0 },
      today: { ...STATS.today, newDone: 0, reviewsDone: 0 },
      days: STATS.days.map((d) => ({ ...d, answers: 0, correct: 0, newWords: 0 }))
    }
  }
}
