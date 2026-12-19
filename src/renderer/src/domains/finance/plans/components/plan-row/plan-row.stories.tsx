import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  MONTH,
  PLAN_PAYOFF,
  PLAN_SAVE,
  PLAN_SHORT,
  RESULT_PAYOFF,
  RESULT_SAVE,
  RESULT_SHORT
} from '../plans.fixtures'
import { PlanRow } from './plan-row'

const meta = {
  title: 'Domains/Finance/Plans/PlanRow',
  component: PlanRow,
  args: {
    plan: PLAN_SAVE,
    index: 0,
    result: RESULT_SAVE,
    month: MONTH,
    active: false,
    onOpen: () => undefined,
    onDown: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanRow>

export default meta
type Story = StoryObj<typeof meta>

export const Fits: Story = {}

export const Short: Story = { args: { plan: PLAN_SHORT, index: 1, result: RESULT_SHORT } }

export const Payoff: Story = { args: { plan: PLAN_PAYOFF, index: 2, result: RESULT_PAYOFF } }

export const Active: Story = { args: { active: true } }

/** The forecast is still being counted: no verdict yet. */
export const NoResult: Story = { args: { result: undefined } }
