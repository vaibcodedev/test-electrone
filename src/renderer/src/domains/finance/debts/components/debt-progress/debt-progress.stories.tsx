import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  DEBT_CARD,
  DEBT_CLOSED,
  DEBT_INSTALLMENT,
  DEBT_OVERDUE,
  DEBT_PLAIN
} from '../debts.fixtures'
import { DebtProgress } from './'

const meta = {
  title: 'Domains/Finance/Debts/DebtProgress',
  component: DebtProgress,
  args: { debt: DEBT_CARD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtProgress>

export default meta
type Story = StoryObj<typeof meta>

/** Part of this month's payment is in. */
export const PaymentDue: Story = {}
/** The payment day passed: the caption in warn. */
export const Overdue: Story = { args: { debt: DEBT_OVERDUE } }
/** No monthly payment: an empty track and the due date. */
export const Plain: Story = { args: { debt: DEBT_PLAIN } }
/** The month's payment was made before «Станом на». */
export const PaidByStart: Story = { args: { debt: DEBT_INSTALLMENT } }
export const Closed: Story = { args: { debt: DEBT_CLOSED } }
/** On the ink of the row open beside the list: a missed term without the warn colour. */
export const OnInk: Story = {
  args: { debt: DEBT_OVERDUE, onInk: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-xl bg-ink p-4 text-ink-foreground [--foreground:var(--ink-foreground)] [--muted-foreground:var(--ink-muted)]">
        <Story />
      </div>
    )
  ]
}
