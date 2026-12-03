import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { SUMMARY } from '../debts.fixtures'
import { DebtsOverview } from './debts-overview'

const meta = {
  title: 'Domains/Finance/Debts/DebtsOverview',
  component: DebtsOverview,
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtsOverview>

export default meta
type Story = StoryObj<typeof meta>

export const WithDebts: Story = {
  decorators: [seeded([[['debts', 'summary', null], SUMMARY]])]
}
export const NothingDue: Story = {
  decorators: [seeded([[['debts', 'summary', null], { ...SUMMARY, dueThisMonth: {}, next: null }]])]
}
/** No open debts: the card renders nothing. */
export const NoDebts: Story = {
  decorators: [seeded([[['debts', 'summary', null], { ...SUMMARY, count: 0 }]])]
}
