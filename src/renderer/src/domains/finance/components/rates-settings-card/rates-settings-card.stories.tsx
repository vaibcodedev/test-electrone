import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ExchangeRatesState } from '@shared/domain/exchange-rates'
import { seeded } from '@/lib/storybook/seed'
import { RATES_EMPTY, RATES_FAILED, RATES_OFF, RATES_ON, RATES_SANDBOX } from '../rates.fixtures'
import { RatesSettingsCard } from './'

const meta = {
  title: 'Domains/Finance/RatesSettingsCard',
  component: RatesSettingsCard,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RatesSettingsCard>

export default meta
type Story = StoryObj<typeof meta>

const withState = (state: ExchangeRatesState): Story => ({
  decorators: [seeded([[['rates', 'state', null], state]])]
})

/** monobank answered: four currencies with the source and the time. */
export const WithRates: Story = withState(RATES_ON)
/** Switched on, nothing taken yet (the first start offline). */
export const NotYet: Story = withState(RATES_EMPTY)
/** The last refresh failed: the reason instead of the hint. */
export const Failed: Story = withState(RATES_FAILED)
/** Switched off: no request, «Оновити зараз» explains why it is off. */
export const SwitchedOff: Story = withState(RATES_OFF)
/** «Тестовий режим»: its data never asks the bank. */
export const InSandbox: Story = withState(RATES_SANDBOX)
