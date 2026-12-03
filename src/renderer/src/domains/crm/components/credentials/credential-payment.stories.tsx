import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CredentialPayment } from './credential-payment'
import { CREDENTIALS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const hosting = CREDENTIALS[4]
const PAYMENT = {
  id: 's1',
  title: 'Домен shop.example.com',
  amount: 15,
  currency: 'USD',
  period: 'yearly' as const,
  ownExpense: true,
  active: true,
  nextAt: Date.now() + 40 * 86_400_000
}

const meta = {
  title: 'Domains/Crm/Credentials/CredentialPayment',
  component: CredentialPayment,
  args: { item: hosting },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialPayment>

export default meta
type Story = StoryObj<typeof meta>

export const NoPayment: Story = {}
export const OwnExpense: Story = { args: { item: { ...hosting, payment: PAYMENT } } }
export const ClientPays: Story = {
  args: { item: { ...hosting, payment: { ...PAYMENT, ownExpense: false } } }
}
export const SwitchedOff: Story = {
  args: { item: { ...hosting, payment: { ...PAYMENT, active: false, nextAt: null } } }
}
export const ViewMode: Story = {
  args: { item: { ...hosting, payment: PAYMENT } },
  decorators: [inRecord(false)]
}
