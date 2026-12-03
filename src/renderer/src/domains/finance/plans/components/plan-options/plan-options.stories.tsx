import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { planOptions } from '@shared/domain/plan-engine'
import { CONTEXT, FORECAST, PLAN_SHORT, RESULT_SHORT } from '../plans.fixtures'
import { Options } from './plan-options'

const meta = {
  title: 'Domains/Finance/Plans/PlanOptions',
  component: Options,
  args: {
    p: PLAN_SHORT,
    r: RESULT_SHORT,
    f: FORECAST,
    ctx: CONTEXT,
    o: planOptions(CONTEXT, PLAN_SHORT.id),
    pending: false
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Options>

export default meta
type Story = StoryObj<typeof meta>

/** The verified ways to make a plan that does not fit work (computed by the pure engine). */
export const Counted: Story = {}
export const Counting: Story = { args: { o: null, pending: true } }
