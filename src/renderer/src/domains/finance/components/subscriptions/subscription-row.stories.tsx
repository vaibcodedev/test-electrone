import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Table, TableBody } from '@/components/ui/table'
import { MONTH, SUBSCRIPTION_ROWS } from '../finance.fixtures'
import { SubscriptionRow } from './subscription-row'

const meta = {
  title: 'Domains/Finance/SubscriptionRow',
  component: SubscriptionRow,
  args: {
    row: SUBSCRIPTION_ROWS[1],
    month: MONTH,
    onEdit: () => undefined,
    onRemove: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <Table className="w-225">
        <TableBody>
          <Story />
        </TableBody>
      </Table>
    )
  ]
} satisfies Meta<typeof SubscriptionRow>

export default meta
type Story = StoryObj<typeof meta>

export const Unpaid: Story = {}
export const Paid: Story = { args: { row: SUBSCRIPTION_ROWS[0] } }
export const ClientPays: Story = { args: { row: SUBSCRIPTION_ROWS[2] } }
export const Yearly: Story = { args: { row: SUBSCRIPTION_ROWS[3] } }
export const Essential: Story = { args: { row: { ...SUBSCRIPTION_ROWS[1], essential: true } } }
