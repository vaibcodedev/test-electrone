import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { OVERDUE_CARDS, TODAY_CARDS } from '../../dashboard.fixtures'
import { TodayCard } from './'

const meta = {
  title: 'Domains/Dashboard/TodayCard',
  component: TodayCard,
  args: { cards: TODAY_CARDS, overdue: OVERDUE_CARDS, className: 'col-span-6' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TodayCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** More missed deadlines than the server lists: the rest is counted in the totals and «Ще N». */
export const ManyOverdue: Story = { args: { overdueTotal: OVERDUE_CARDS.length + 14 } }
export const NoOverdue: Story = { args: { overdue: [] } }
export const AllDone: Story = {
  args: { cards: TODAY_CARDS.filter((c) => c.columnIsDone), overdue: [] }
}
export const Empty: Story = { args: { cards: [], overdue: [] } }
