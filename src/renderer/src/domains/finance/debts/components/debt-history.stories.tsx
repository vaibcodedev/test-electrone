import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { DEBT_CARD, HISTORY } from './debts.fixtures'
import { History } from './debt-history'

const meta = {
  title: 'Domains/Finance/Debts/DebtHistory',
  component: History,
  args: { debt: DEBT_CARD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof History>

export default meta
type Story = StoryObj<typeof meta>

export const WithEntries: Story = {
  decorators: [withSeed([[['debts', 'history', DEBT_CARD.id], HISTORY]])]
}
export const Long: Story = {
  decorators: [
    withSeed([
      [
        ['debts', 'history', DEBT_CARD.id],
        Array.from({ length: 14 }, (_, i) => ({ ...HISTORY[i % 5], id: `h${i}` }))
      ]
    ])
  ]
}
export const Empty: Story = { decorators: [withSeed([[['debts', 'history', DEBT_CARD.id], []]])] }
