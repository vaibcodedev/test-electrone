import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST, RESULT_SAVE } from '../../plans.fixtures'
import { Rates } from './rates'

const meta = {
  title: 'Domains/Finance/Plans/Rates',
  component: Rates,
  args: { f: FORECAST, settings: CONTEXT.settings, r: RESULT_SAVE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Rates>

export default meta
type Story = StoryObj<typeof meta>

export const WithRates: Story = {}
export const WithoutPlan: Story = { args: { r: undefined } }
/** A foreign currency is in use but has no rate: nothing is counted 1:1. */
export const MissingRate: Story = {
  args: {
    f: { ...FORECAST, missingRates: ['USD'], rates: [] },
    settings: { ...CONTEXT.settings, rates: [] }
  }
}
