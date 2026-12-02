import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BillingEdit } from './billing-edit'
import { BillingView } from './billing-view'
import { CLIENT } from '../crm.fixtures'

/** The client's «Оплата за замовчуванням»: the read-only line and the editor. */
const meta = {
  title: 'Domains/Crm/Client/Billing',
  component: BillingView,
  args: { c: CLIENT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BillingView>

export default meta
type Story = StoryObj<typeof meta>

export const ViewHourly: Story = {}
export const ViewFixed: Story = { args: { c: { ...CLIENT, defaultBilling: 'fixed' } } }
export const ViewRetainer: Story = { args: { c: { ...CLIENT, defaultBilling: 'retainer' } } }
export const ViewNone: Story = { args: { c: { ...CLIENT, defaultBilling: 'none' } } }
export const Edit: Story = {
  render: (args): ReactElement => <BillingEdit c={args.c} patch={() => undefined} />
}
