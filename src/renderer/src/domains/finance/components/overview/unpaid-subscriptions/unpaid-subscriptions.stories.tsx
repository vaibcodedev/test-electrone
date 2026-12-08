import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { MONTH, SUBSCRIPTION_ROWS } from '../../finance.fixtures'
import { UnpaidSubscriptions } from './'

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

const seedRows = (rows: typeof SUBSCRIPTION_ROWS): ReturnType<typeof seeded> =>
  seeded([
    [['finance', 'subscriptionMonth', { month: MONTH }], rows],
    [['finance', 'subscriptions', null], rows]
  ])

export const SomeUnpaid: Story = { decorators: [seedRows(SUBSCRIPTION_ROWS)] }
export const AllPaid: Story = {
  decorators: [
    seedRows(SUBSCRIPTION_ROWS.map((r) => ({ ...r, expenseId: 'e', paidAmount: r.amount })))
  ]
}
export const NoPayments: Story = { decorators: [seedRows([])] }
/** More than five: the rest behind «Показати ще». */
export const Long: Story = {
  decorators: [
    seedRows(
      Array.from({ length: 12 }, (_, i) => ({
        ...SUBSCRIPTION_ROWS[0],
        id: `s${i}`,
        title: `Платіж ${i + 1}`,
        expenseId: null
      }))
    )
  ]
}
