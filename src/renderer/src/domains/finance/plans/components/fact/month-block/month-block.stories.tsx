import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RESULT_PAYOFF, RESULT_SAVE } from '../../plans.fixtures'
import { MonthBlock } from './month-block'

const month = (
  r: typeof RESULT_SAVE,
  m: { plan: number; done: number; rest: number; behind: number }
): typeof RESULT_SAVE => ({ ...r, month: { month: r.start, ...m } })

const meta = {
  title: 'Domains/Finance/Plans/MonthBlock',
  component: MonthBlock,
  args: { r: month(RESULT_SAVE, { plan: 15_000, done: 5000, rest: 10_000, behind: 0 }) },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MonthBlock>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Done: Story = {
  args: { r: month(RESULT_SAVE, { plan: 15_000, done: 15_000, rest: 0, behind: 0 }) }
}
export const Behind: Story = {
  args: { r: month(RESULT_SAVE, { plan: 15_000, done: 2000, rest: 4000, behind: 9000 }) }
}
export const PayOff: Story = {
  args: { r: month(RESULT_PAYOFF, { plan: 8000, done: 3000, rest: 5000, behind: 0 }) }
}
/** No current-month data: renders nothing. */
export const NoMonth: Story = { args: { r: { ...RESULT_SAVE, month: null } } }
