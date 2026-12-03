import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEBT_CARD, DEBT_OWED, HISTORY } from '../debts.fixtures'
import { HistoryRow } from './history-row'

const meta = {
  title: 'Domains/Finance/Debts/HistoryRow',
  component: HistoryRow,
  args: { row: HISTORY[0], debt: DEBT_CARD, onEdit: () => undefined, onRemove: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <ul className="w-120">
        <Story />
      </ul>
    )
  ]
} satisfies Meta<typeof HistoryRow>

export default meta
type Story = StoryObj<typeof meta>

export const RepayWithCharge: Story = {}
export const Interest: Story = { args: { row: HISTORY[1] } }
export const Borrow: Story = { args: { row: HISTORY[2] } }
export const Reconcile: Story = { args: { row: HISTORY[3] } }
export const OwedDirection: Story = { args: { debt: DEBT_OWED } }
export const HugeAmount: Story = {
  args: { row: { ...HISTORY[2], amount: 12_500_000, delta: 12_500_000, balanceAfter: 12_522_400 } }
}
