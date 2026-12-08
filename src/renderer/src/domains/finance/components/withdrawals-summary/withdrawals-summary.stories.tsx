import type { Meta, StoryObj } from '@storybook/react-vite'
import { WithdrawalsSummary } from './'

const meta = {
  title: 'Domains/Finance/WithdrawalsSummary',
  component: WithdrawalsSummary,
  args: { count: 2, amount: { USD: 1200 }, fee: { USD: 24 }, received: { UAH: 48_300 } }
} satisfies Meta<typeof WithdrawalsSummary>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoFees: Story = { args: { fee: {} } }
/** Huge sums in several currencies: the main one shortened, the rest «+ …» in the hint line. */
export const Extreme: Story = {
  args: {
    count: 14,
    amount: { USD: 100_000_000, EUR: 8400, GBP: 900, PLN: 120 },
    fee: { USD: 2_500_000, EUR: 150 },
    received: { USD: 97_000_000, UAH: 100_000_000 }
  }
}
