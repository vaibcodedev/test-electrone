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
import { Verdict } from './verdict'

const meta = {
  title: 'Domains/Finance/Plans/Verdict',
  component: Verdict,
  args: {
    p: PLAN_SAVE,
    r: RESULT_SAVE,
    f: FORECAST,
    ctx: CONTEXT,
    o: null,
    blocker: null
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Verdict>

export default meta
type Story = StoryObj<typeof meta>

export const Fits: Story = {}
export const DoesNotFit: Story = { args: { p: PLAN_SHORT, r: RESULT_SHORT } }
export const DoesNotFitBlocked: Story = {
  args: { p: PLAN_SHORT, r: RESULT_SHORT, blocker: 'Новий ноутбук' }
}
export const PayOff: Story = { args: { p: PLAN_PAYOFF, r: RESULT_PAYOFF } }
export const Cushion: Story = { args: { p: PLAN_CUSHION, r: RESULT_CUSHION } }
export const Invalid: Story = {
  args: { r: { ...RESULT_SAVE, status: 'invalid', problem: 'Вкажіть суму більше 0' } }
}
export const NeedsRate: Story = { args: { r: { ...RESULT_SAVE, status: 'needs-rate' } } }
