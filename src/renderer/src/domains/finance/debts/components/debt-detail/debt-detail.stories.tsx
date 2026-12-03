import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import {
  DEBT_CARD,
  DEBT_CLOSED,
  DEBT_LONG,
  DEBT_OWED,
  DEBT_PLAIN,
  HISTORY
} from '../debts.fixtures'
import { DebtDetail } from './debt-detail'

const meta = {
  title: 'Domains/Finance/Debts/DebtDetail',
  component: DebtDetail,
  args: { debt: DEBT_CARD, onClose: () => undefined },
  decorators: [
    seeded([
      [['debts', 'history', DEBT_CARD.id], HISTORY],
      [['debts', 'history', DEBT_PLAIN.id], []],
      [['debts', 'history', DEBT_OWED.id], []],
      [['debts', 'history', DEBT_CLOSED.id], []],
      [['debts', 'history', DEBT_LONG.id], []]
    ]),
    (Story): ReactElement => (
      <div className="h-190 w-130 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Card: Story = {}
export const FriendsDebt: Story = { args: { debt: DEBT_PLAIN } }
export const OwedToMe: Story = { args: { debt: DEBT_OWED } }
export const Closed: Story = { args: { debt: DEBT_CLOSED } }
export const LongTitleAndNote: Story = { args: { debt: DEBT_LONG } }
