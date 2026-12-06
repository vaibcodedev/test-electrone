import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BillingView } from './billing-view'
import { CLIENT } from '../../crm.fixtures'

/** The client's «Оплата за замовчуванням»: the read-only line. */
const meta = {
  title: 'Domains/Crm/Client/BillingView',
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

export const Hourly: Story = {}
export const Fixed: Story = { args: { c: { ...CLIENT, defaultBilling: 'fixed' } } }
export const Retainer: Story = { args: { c: { ...CLIENT, defaultBilling: 'retainer' } } }
export const None: Story = { args: { c: { ...CLIENT, defaultBilling: 'none' } } }
