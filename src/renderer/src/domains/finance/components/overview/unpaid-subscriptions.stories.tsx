import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MONTH, SUBSCRIPTION_ROWS } from '../finance.fixtures'
import { UnpaidSubscriptions } from './unpaid-subscriptions'

const meta = {
  title: 'Domains/Finance/UnpaidSubscriptions',
  component: UnpaidSubscriptions,
  args: { month: MONTH, onAdd: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UnpaidSubscriptions>

export default meta
type Story = StoryObj<typeof meta>

const seeded = (rows: typeof SUBSCRIPTION_ROWS): ReturnType<typeof withSeed> =>
  withSeed([
    [['finance', 'subscriptionMonth', { month: MONTH }], rows],
    [['finance', 'subscriptions', null], rows]
  ])

export const SomeUnpaid: Story = { decorators: [seeded(SUBSCRIPTION_ROWS)] }
export const AllPaid: Story = {
  decorators: [
    seeded(SUBSCRIPTION_ROWS.map((r) => ({ ...r, expenseId: 'e', paidAmount: r.amount })))
  ]
}
export const NoPayments: Story = { decorators: [seeded([])] }
