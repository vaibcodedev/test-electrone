import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CONTEXT,
  FORECAST,
  PLAN_CUSHION,
  PLAN_PAYOFF,
  PLAN_SAVE,
  PLAN_SHORT,
  RESULT_CUSHION,
  RESULT_PAYOFF,
  RESULT_SAVE,
  RESULT_SHORT
} from '../plans.fixtures'
import { PlanDetail } from './plan-detail'

const meta = {
  title: 'Domains/Finance/Plans/PlanDetail',
  component: PlanDetail,
  args: {
    plan: PLAN_SAVE,
    result: RESULT_SAVE,
    forecast: FORECAST,
    ctx: CONTEXT,
    options: null,
    optionsPending: false,
    onClose: () => undefined,
    onUp: () => undefined,
    onDown: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="h-200 w-140 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Fits: Story = {}
export const DoesNotFit: Story = {
  args: { plan: PLAN_SHORT, result: RESULT_SHORT, optionsPending: true }
}
export const PayOff: Story = { args: { plan: PLAN_PAYOFF, result: RESULT_PAYOFF } }
export const Cushion: Story = { args: { plan: PLAN_CUSHION, result: RESULT_CUSHION } }
