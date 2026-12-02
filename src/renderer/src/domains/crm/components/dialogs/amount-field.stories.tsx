import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AmountField } from './amount-field'

const meta = {
  title: 'Domains/Crm/Dialogs/AmountField',
  component: AmountField,
  args: {
    id: 'amount',
    billing: 'fixed',
    value: 3200,
    onChange: () => undefined,
    currency: 'USD',
    max: 100_000_000,
    onValidityChange: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AmountField>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState(0)
  return (
    <AmountField
      id="a"
      billing="hourly"
      value={value}
      onChange={setValue}
      currency="EUR"
      max={100_000}
      onValidityChange={() => undefined}
    />
  )
}

export const Fixed: Story = {}
export const Hourly: Story = { args: { billing: 'hourly', value: 35 } }
export const Retainer: Story = { args: { billing: 'retainer', value: 800 } }
export const ClientDefault: Story = { args: { forClient: true, billing: 'hourly', value: 35 } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
