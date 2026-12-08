import type { Meta, StoryObj } from '@storybook/react-vite'
import { SUMMARY } from '../debts.fixtures'
import { DebtsSummary } from './'

const meta = {
  title: 'Domains/Finance/Debts/DebtsSummary',
  component: DebtsSummary,
  args: { summary: SUMMARY }
} satisfies Meta<typeof DebtsSummary>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Loading: Story = { args: { summary: undefined } }
/** Huge sums in five currencies and a long name of the nearest debt: nothing leaves its tile. */
export const Extreme: Story = {
  args: {
    summary: {
      ...SUMMARY,
      owe: { USD: 100_000_000, EUR: 3500, UAH: 6100, PLN: 8500 },
      owed: { USD: 13_500, EUR: 16_000, UAH: 100_000_000 },
      dueThisMonth: { USD: 100_000_000, EUR: 100, UAH: 100, PLN: 100 },
      next: {
        id: 'db2',
        at: Date.now() - 86_400_000,
        title: 'Суперкаліфраджилістікекспіалідоціозний '.repeat(4),
        amount: 100_000_000,
        currency: 'USD',
        overdue: true
      }
    }
  }
}
/** Nothing owed either way, the month paid. */
export const Quiet: Story = {
  args: { summary: { ...SUMMARY, owe: {}, owed: {}, dueThisMonth: {}, next: null } }
}
