import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { forecastPlans } from '@shared/domain/plan-engine'
import type { PlanContext } from '@shared/domain/plans'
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

const BANK: PlanContext['autoRates'] = [
  { currency: 'USD', sell: 45.16, buy: 45.5602, source: 'monobank', at: CONTEXT.now - 2 * 3600_000 }
]
const AUTO: PlanContext = {
  ...CONTEXT,
  settings: { ...CONTEXT.settings, rates: [] },
  autoRates: BANK
}

/** Nothing typed: the bank's latest rates, with the source and the time under the fields. */
export const FromBank: Story = {
  args: { f: forecastPlans(AUTO), settings: AUTO.settings }
}
/** The person's own rate wins over the bank's; «Скинути до автоматичного» brings the bank's back. */
export const OwnOverBank: Story = {
  args: { f: forecastPlans({ ...CONTEXT, autoRates: BANK }), settings: CONTEXT.settings }
}
