import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CONTEXT,
  FORECAST,
  RESULT_CUSHION,
  RESULT_PAYOFF,
  RESULT_SAVE,
  RESULT_SHORT
} from '../plans.fixtures'
import { Schedule } from './schedule'

const meta = {
  title: 'Domains/Finance/Plans/Schedule',
  component: Schedule,
  args: { f: FORECAST, r: RESULT_SAVE, ctx: CONTEXT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Schedule>

export default meta
type Story = StoryObj<typeof meta>

export const Saving: Story = {}
export const NotFitting: Story = { args: { r: RESULT_SHORT } }
export const DebtPayoff: Story = { args: { r: RESULT_PAYOFF } }
export const Cushion: Story = { args: { r: RESULT_CUSHION } }
