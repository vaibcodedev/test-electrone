import type { Meta, StoryObj } from '@storybook/react-vite'
import { WITHDRAWAL } from '../finance.fixtures'
import { WithdrawalsTable } from './'

const ROWS = [
  WITHDRAWAL,
  {
    ...WITHDRAWAL,
    id: 'w2',
    currency: 'EUR' as const,
    amount: 1200,
    fee: 0,
    received: 1200,
    receivedCurrency: 'EUR' as const,
    method: '',
    rate: 1
  }
]

const meta = {
  title: 'Domains/Finance/WithdrawalsTable',
  component: WithdrawalsTable,
  args: {
    rows: ROWS,
    totals: {
      amount: { USD: 500, EUR: 1200 },
      fee: { USD: 10 },
      received: { UAH: 20_188, EUR: 1200 }
    },
    platformName: new Map(),
    onEdit: () => undefined,
    onRemove: () => undefined
  }
} satisfies Meta<typeof WithdrawalsTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A narrow card (960 with the AI chat): the row folds into two levels — date under «Звідки», the fee under the sum,
 * the actions under «Надійшло». */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
}
