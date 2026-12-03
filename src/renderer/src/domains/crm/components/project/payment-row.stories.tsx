import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Table, TableBody } from '@/components/ui/table'
import { PaymentRow } from './payment-row'
import { PAYMENTS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Project/PaymentRow',
  component: PaymentRow,
  args: { payment: PAYMENTS[0], stage: true, currency: 'USD', showNote: true },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Table>
          <TableBody>
            <Story />
          </TableBody>
        </Table>
      </div>
    )
  ]
} satisfies Meta<typeof PaymentRow>

export default meta
type Story = StoryObj<typeof meta>

export const Paid: Story = {}
export const InvoicedOverdue: Story = { args: { payment: PAYMENTS[1] } }
export const Expected: Story = { args: { payment: PAYMENTS[2] } }
export const Cancelled: Story = { args: { payment: { ...PAYMENTS[2], status: 'cancelled' } } }
export const PlainPayment: Story = { args: { stage: false, showNote: false } }
export const ViewMode: Story = { decorators: [inRecord(false)] }
