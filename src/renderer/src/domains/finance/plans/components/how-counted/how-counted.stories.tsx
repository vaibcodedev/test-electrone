import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST, RESULT_PAYOFF, RESULT_SAVE, RESULT_SHORT } from '../plans.fixtures'
import { HowCounted } from './how-counted'

const meta = {
  title: 'Domains/Finance/Plans/HowCounted',
  component: HowCounted,
  args: { f: FORECAST, r: RESULT_SAVE, ctx: CONTEXT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof HowCounted>

export default meta
type Story = StoryObj<typeof meta>

export const Fits: Story = {}
export const NotFitting: Story = { args: { r: RESULT_SHORT } }
export const PayOff: Story = { args: { r: RESULT_PAYOFF } }
