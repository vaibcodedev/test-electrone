import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { baseMinus, BaseTally } from '@shared/domain/finance'
import { BaseMoneyValue } from './'

const income = new BaseTally('UAH').add(8000, 'UAH', 1).add(120, 'USD', 41.5).money()
const spent = new BaseTally('UAH').add(5, 'USD', 41.5).money()

const meta = {
  title: 'Common/Data/BaseMoneyValue',
  component: BaseMoneyValue,
  args: { money: income }
} satisfies Meta<typeof BaseMoneyValue>

export default meta
type Story = StoryObj<typeof meta>

/** Hryvnias and dollars as one number; the breakdown and the rate are in the tooltip. */
export const Mixed: Story = {}

/** Everything in the base: a plain sum, no tooltip. */
export const BaseOnly: Story = { args: { money: new BaseTally('UAH').add(8000, 'UAH', 1).money() } }

/** Profit: 8 000 ₴ − 5 $ at 41,5 ₴/$ = 7 792,50 ₴. */
export const Profit: Story = {
  args: { money: baseMinus(new BaseTally('UAH').add(8000, 'UAH', 1).money(), spent) }
}

/** A rate not known yet: the amount stays apart, under the number. */
export const RateComing: Story = {
  args: { money: new BaseTally('UAH').add(8000, 'UAH', 1).add(5, 'USD', null).money() }
}

export const OnInk: Story = {
  render: (args): ReactElement => (
    <div className="w-56 rounded-2xl bg-ink p-4 font-display text-stat-sm text-ink-foreground">
      <BaseMoneyValue
        {...args}
        tone="ink"
        money={new BaseTally('UAH').add(8000, 'UAH', 1).add(-5, 'USD', null).money()}
      />
    </div>
  )
}
