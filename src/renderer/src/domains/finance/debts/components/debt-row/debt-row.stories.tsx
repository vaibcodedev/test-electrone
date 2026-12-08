import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  DEBT_CARD,
  DEBT_CLOSED,
  DEBT_INSTALLMENT,
  DEBT_LONG,
  DEBT_OVERDUE,
  DEBT_OVERPAID,
  DEBT_OWED,
  DEBT_PLAIN
} from '../debts.fixtures'
import { DebtRow } from './'

const ALL = [
  DEBT_CARD,
  DEBT_OVERDUE,
  DEBT_PLAIN,
  DEBT_INSTALLMENT,
  DEBT_OWED,
  DEBT_LONG,
  DEBT_CLOSED,
  DEBT_OVERPAID
]

const meta = {
  title: 'Domains/Finance/Debts/DebtRow',
  component: DebtRow,
  args: { debt: DEBT_CARD, active: false, onOpen: () => {} },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-5xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtRow>

export default meta
type Story = StoryObj<typeof meta>

export const PaymentDue: Story = {}
export const Overdue: Story = { args: { debt: DEBT_OVERDUE } }
export const Selected: Story = { args: { active: true } }
export const Closed: Story = { args: { debt: DEBT_CLOSED } }
export const Overpaid: Story = { args: { debt: DEBT_OVERPAID } }
/** A huge balance and a long name: «100 млн грн», the name in two lines. */
export const Extreme: Story = { args: { debt: { ...DEBT_LONG, balance: 100_000_000 } } }

/** The columns line up from row to row, whatever the name and the status. */
export const List: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-2">
      {ALL.map((d) => (
        <DebtRow key={d.id + d.title} debt={d} active={false} onOpen={() => {}} />
      ))}
    </div>
  )
}

/** Beside an open debt: the narrow list stacks the columns. */
export const Narrow: Story = {
  render: (): ReactElement => (
    <div className="flex w-90 flex-col gap-2">
      {ALL.slice(0, 3).map((d) => (
        <DebtRow key={d.id} debt={d} active={d === DEBT_OVERDUE} onOpen={() => {}} />
      ))}
    </div>
  )
}
