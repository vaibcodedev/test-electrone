import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  DEBT_CARD,
  DEBT_CLOSED,
  DEBT_INSTALLMENT,
  DEBT_OVERDUE,
  DEBT_OVERPAID,
  DEBT_PLAIN
} from '../debts.fixtures'
import { StatusBadge } from './status-badge'

const meta = {
  title: 'Domains/Finance/Debts/StatusBadge',
  component: StatusBadge,
  args: { debt: DEBT_CARD }
} satisfies Meta<typeof StatusBadge>

export default meta
type Story = StoryObj<typeof meta>

export const PaymentDue: Story = {}
export const Plain: Story = { args: { debt: DEBT_PLAIN } }
export const PaidThisMonth: Story = { args: { debt: DEBT_INSTALLMENT } }
export const Closed: Story = { args: { debt: DEBT_CLOSED } }
export const Overpaid: Story = { args: { debt: DEBT_OVERPAID } }
export const OnActiveTile: Story = { args: { active: true } }
export const Overdue: Story = { args: { debt: DEBT_OVERDUE } }
