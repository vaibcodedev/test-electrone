import type { ReactElement } from 'react'
import { Check } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MarkAmountAction } from './mark-amount-action'

const meta = {
  title: 'Domains/Finance/MarkAmountAction',
  component: MarkAmountAction,
  args: {
    label: 'Позначити оплаченим',
    icon: <Check />,
    fieldLabel: 'Сума оплати',
    submitLabel: 'Оплачено',
    currency: 'USD',
    initial: 15,
    range: { min: 0, max: 100_000 },
    onSubmit: () => Promise.resolve()
  },
  decorators: [
    (Story): ReactElement => (
      <div className="h-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MarkAmountAction>

export default meta
type Story = StoryObj<typeof meta>

/** An icon button; click it to open the amount popover. */
export const Usd: Story = {}
export const Uah: Story = { args: { currency: 'UAH', initial: 20_000, label: 'Отримано' } }
