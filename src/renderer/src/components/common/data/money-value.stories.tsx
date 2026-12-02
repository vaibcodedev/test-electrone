import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoneyLines, MoneyValue } from './money-value'

const meta = {
  title: 'Common/Data/MoneyValue',
  component: MoneyValue,
  args: { amount: 1250, currency: 'USD' }
} satisfies Meta<typeof MoneyValue>

export default meta
type Story = StoryObj<typeof meta>

export const Small: Story = {}

export const WithSign: Story = { args: { sign: true } }

/** A big sum is shortened («55 млн USD»); the exact amount is in the tooltip. */
export const Compact: Story = { args: { amount: 55_300_000 } }

/** Never wider than its tile: the sum is cut with «…». */
export const InNarrowTile: Story = {
  render: (args): ReactElement => (
    <div className="w-24 rounded-2xl bg-surface p-3 font-display text-headline">
      <MoneyValue {...args} amount={123_456.78} currency="UAH" />
    </div>
  )
}

/** One line per currency, never converted. */
export const Lines: Story = {
  render: (): ReactElement => (
    <div className="flex gap-8 text-body">
      <MoneyLines value={{ USD: 4200, UAH: 85000 }} />
      <MoneyLines value={{ USD: 4200, EUR: -300 }} sign compact emptyLabel="ще немає виплат" />
      <MoneyLines value={{}} />
      <MoneyLines value={{}} compact emptyLabel="ще немає виплат" />
    </div>
  )
}
