import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CONTEXT,
  CONTRIBUTION,
  FORECAST,
  PLAN_PAYOFF,
  PLAN_SAVE,
  RESULT_PAYOFF,
  RESULT_SAVE
} from '../plans.fixtures'
import { PlanFact } from './plan-fact'

const meta = {
  title: 'Domains/Finance/Plans/PlanFact',
  component: PlanFact,
  args: { p: PLAN_SAVE, r: RESULT_SAVE, f: FORECAST, ctx: CONTEXT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanFact>

export default meta
type Story = StoryObj<typeof meta>

export const NoFacts: Story = {}
export const WithContribution: Story = {
  args: { ctx: { ...CONTEXT, contributions: [CONTRIBUTION] } }
}
export const PayOff: Story = { args: { p: PLAN_PAYOFF, r: RESULT_PAYOFF } }
