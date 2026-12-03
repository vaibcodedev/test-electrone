import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DEBT_CARD, DEBT_INSTALLMENT, DEBT_PLAIN } from '../../../debts/components/debts.fixtures'
import type { PlanFieldsValue } from '../../model/types'
import { DebtPicker } from './debt-picker'

function Stateful({ initial }: { initial: Partial<PlanFieldsValue> }): ReactElement {
  const [value, setValue] = useState<PlanFieldsValue>({
    kind: 'payoff',
    amount: null,
    currency: 'UAH',
    deadline: '2027-12',
    startMonth: '2026-12',
    saved: 0,
    savedCurrency: null,
    cushionMonths: null,
    debtIds: null,
    debtOrder: 'deadline',
    ...initial
  })
  return (
    <div className="w-130">
      <DebtPicker value={value} onChange={(patch) => setValue((v) => ({ ...v, ...patch }))} />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/Plans/DebtPicker',
  component: Stateful,
  args: { initial: {} },
  decorators: [
    seeded([
      [
        ['debts', 'list', { direction: 'owe' }],
        [DEBT_CARD, DEBT_INSTALLMENT, DEBT_PLAIN]
      ]
    ])
  ]
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const AllDebts: Story = {}
export const ChosenDebts: Story = { args: { initial: { debtIds: ['db2'], debtOrder: 'rate' } } }
