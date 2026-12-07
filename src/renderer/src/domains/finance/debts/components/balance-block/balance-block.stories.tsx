import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  DEBT_CARD,
  DEBT_CLOSED,
  DEBT_INSTALLMENT,
  DEBT_OVERDUE,
  DEBT_OVERPAID,
  DEBT_OWED,
  DEBT_PLAIN
} from '../debts.fixtures'
import { BalanceBlock } from './balance-block'

const meta = {
  title: 'Domains/Finance/Debts/BalanceBlock',
  component: BalanceBlock,
  args: { debt: DEBT_CARD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BalanceBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Card: Story = {}
export const Plain: Story = { args: { debt: DEBT_PLAIN } }
export const PaidByStart: Story = { args: { debt: DEBT_INSTALLMENT } }
export const Owed: Story = { args: { debt: DEBT_OWED } }
export const Closed: Story = { args: { debt: DEBT_CLOSED } }
export const Overpaid: Story = { args: { debt: DEBT_OVERPAID } }
export const Overdue: Story = { args: { debt: DEBT_OVERDUE } }
