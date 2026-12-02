import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { BillingType } from '@shared/domain/crm'
import { BillingPicker } from './billing-picker'

const meta = {
  title: 'Domains/Crm/BillingPicker',
  component: BillingPicker,
  args: { value: 'fixed', onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-sm">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BillingPicker>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ start }: { start: BillingType }): ReactElement {
  const [value, setValue] = useState(start)
  return <BillingPicker value={value} onChange={setValue} />
}

export const Fixed: Story = {}
export const Hourly: Story = { args: { value: 'hourly' } }
export const Interactive: Story = { render: (): ReactElement => <Demo start="retainer" /> }
