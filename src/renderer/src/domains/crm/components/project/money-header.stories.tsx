import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoneyHeader } from './money-header'
import { PROJECT, PROJECT_HOURLY } from '../crm.fixtures'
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
export const FreeProject: Story = {
  args: { p: { ...PROJECT, billing: 'none', fixedPrice: 0, paidAmount: 0, outstandingAmount: 0 } }
}
export const NoAmountYet: Story = {
  args: { p: { ...PROJECT, fixedPrice: 0, paidAmount: 0, outstandingAmount: 0, earnedAmount: 0 } }
}
