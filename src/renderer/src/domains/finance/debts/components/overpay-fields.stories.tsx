import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { OverpayFields } from './overpay-fields'

type Props = Parameters<typeof OverpayFields>[0]

function Stateful(args: Omit<Props, 'value' | 'onChange'>): ReactElement {
  const [value, setValue] = useState<Props['value']>(null)
  return (
    <div className="w-120">
      <OverpayFields {...args} value={value} onChange={setValue} />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/Debts/OverpayFields',
  component: Stateful,
  args: {
    id: 'overpay',
    owe: true,
    over: 1500,
    laterOver: null,
    closeAmount: 22_400,
    money: (n: number) => `${n.toLocaleString('uk')} ₴`
  }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const OverBalance: Story = {}
export const LaterOver: Story = { args: { over: null, laterOver: 800 } }
export const OwedToMe: Story = { args: { owe: false } }
