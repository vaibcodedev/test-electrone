import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { GoalCard } from './'
import { bindMenu } from '@/components/common/record-menu'
import { goalMenu } from '../../../model/goal-menu'
import { GOAL, GOAL_DONE, GOAL_PROGRESS } from '../../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Goals/GoalCard',
  component: GoalCard,
  args: { g: GOAL_PROGRESS, platformName: 'Upwork' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GoalCard>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Done: Story = { args: { g: GOAL_DONE } }
export const Behind: Story = {
  args: {
    g: { ...GOAL_PROGRESS, current: 1, ratio: 1 / 15, periodStart: Date.now() - 6 * 86_400_000 }
  }
}
export const Paused: Story = { args: { g: { ...GOAL_PROGRESS, active: false } } }
export const AllPlatforms: Story = { args: { platformName: undefined } }
export const WithMenu: Story = {
  args: { menu: bindMenu(goalMenu, GOAL, { onEdit: () => undefined }) }
}
/** On the freelance overview the name leads to «Цілі». */
export const LinkedFromOverview: Story = {
  args: { to: '/freelance/goals', menu: bindMenu(goalMenu, GOAL, { onEdit: () => undefined }) }
}
/** A long custom name and the biggest sum: the name wraps to two lines, the number keeps its line. */
export const LongTitleBigSum: Story = {
  args: {
    g: {
      ...GOAL_DONE,
      title: 'Чистий дохід від усіх платформ і прямих замовлень за весь цей місяць',
      target: 99_999_999,
      current: 12_345_678,
      ratio: 12_345_678 / 99_999_999
    },
    menu: bindMenu(goalMenu, GOAL, { onEdit: () => undefined })
  }
}
export const Loading: Story = {
  render: (): ReactElement => <RecordCardSkeleton className="min-h-56" />
}
