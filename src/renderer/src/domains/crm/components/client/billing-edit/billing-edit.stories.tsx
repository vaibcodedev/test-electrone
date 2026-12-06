import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BillingEdit } from './billing-edit'
import { CLIENT } from '../../crm.fixtures'

/** The client's «Оплата за замовчуванням»: the editor. */
const meta = {
  title: 'Domains/Crm/Client/BillingEdit',
  component: BillingEdit,
  args: { c: CLIENT, patch: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BillingEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Fixed: Story = { args: { c: { ...CLIENT, defaultBilling: 'fixed' } } }
