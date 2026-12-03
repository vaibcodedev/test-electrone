import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DEBT_CARD, HISTORY } from '../../../../debts/components/debts.fixtures'
import { PaymentDialog } from './payment-dialog'

const meta = {
  title: 'Domains/Finance/Plans/PaymentDialog',
  component: PaymentDialog,
  args: { debtId: DEBT_CARD.id, entryId: null, open: true, onOpenChange: () => undefined },
  decorators: [
    seeded([
      [['debts', 'get', DEBT_CARD.id], DEBT_CARD],
      [['debts', 'history', DEBT_CARD.id], HISTORY]
    ])
  ]
} satisfies Meta<typeof PaymentDialog>

export default meta
type Story = StoryObj<typeof meta>

export const NewPayment: Story = {}
export const EditPayment: Story = { args: { entryId: HISTORY[0].id } }
