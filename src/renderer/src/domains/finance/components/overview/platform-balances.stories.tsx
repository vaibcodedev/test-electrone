import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MONTH, OVERVIEW } from '../finance.fixtures'
import { PlatformBalances } from './platform-balances'

const meta = {
  title: 'Domains/Finance/PlatformBalances',
  component: PlatformBalances,
  args: { month: MONTH },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlatformBalances>

export default meta
type Story = StoryObj<typeof meta>

const nothingEarned = OVERVIEW.months.map((m) => ({
  ...m,
  net: {},
  income: {},
  expenses: {},
  profit: {}
}))

export const WithBalances: Story = {
  decorators: [withSeed([[['finance', 'overview', null], OVERVIEW]])]
}
export const AllWithdrawn: Story = {
  decorators: [withSeed([[['finance', 'overview', null], { ...OVERVIEW, platformBalances: [] }]])]
}
/** A new base: nothing earned, nothing on platforms. */
export const NewBase: Story = {
  decorators: [
    withSeed([
      [['finance', 'overview', null], { ...OVERVIEW, platformBalances: [], months: nothingEarned }]
    ])
  ]
}
