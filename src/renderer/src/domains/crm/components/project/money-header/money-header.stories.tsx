import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoneyHeader } from './'
import { PROJECT, PROJECT_HOURLY } from '../../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Project/MoneyHeader',
  component: MoneyHeader,
  args: { p: PROJECT, overdue: false },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MoneyHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Fixed: Story = {}
export const Overdue: Story = { args: { overdue: true } }
export const Hourly: Story = { args: { p: PROJECT_HOURLY } }
export const Retainer: Story = {
  args: { p: { ...PROJECT, billing: 'retainer', fixedPrice: 800, retainerMonths: 3 } }
}
/** Paused: the months stop at the pause, the caption says since when. */
export const RetainerPaused: Story = {
  args: {
    p: {
      ...PROJECT,
      billing: 'retainer',
      fixedPrice: 800,
      retainerMonths: 3,
      status: 'paused',
      pausedAt: new Date(2026, 2, 10).getTime()
    }
  }
}
export const FreeProject: Story = {
  args: {
    p: { ...PROJECT, billing: 'none', fixedPrice: 0, paidAmount: 0, paid: {}, outstandingAmount: 0 }
  }
}
export const NoAmountYet: Story = {
  args: {
    p: { ...PROJECT, fixedPrice: 0, paidAmount: 0, paid: {}, outstandingAmount: 0, earnedAmount: 0 }
  }
}
/** Part paid in another currency: «Оплачено» lists both, the progress and «Залишилося отримати» stay in USD. */
export const OtherCurrency: Story = {
  args: { p: { ...PROJECT, paid: { USD: 1600, EUR: 400 }, netPaid: { USD: 1440, EUR: 360 } } }
}
