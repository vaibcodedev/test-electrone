import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DEBT_CARD, DEBT_INSTALLMENT } from '../../../debts/components/debts.fixtures'
import type { PlanFieldsValue } from '../../model/types'
import { MONTH } from '../plans.fixtures'
import { PlanFields } from './plan-fields'

const BASE: PlanFieldsValue = {
  kind: 'save',
  amount: 120_000,
  currency: 'UAH',
  deadline: '2027-08',
  startMonth: MONTH,
  saved: 20_000,
  savedCurrency: null,
  cushionMonths: null,
  debtIds: null,
  debtOrder: 'deadline'
}

function Stateful({
  initial,
  savedUnknown
}: {
  initial: Partial<PlanFieldsValue>
  savedUnknown?: string
}): ReactElement {
  const [value, setValue] = useState<PlanFieldsValue>({ ...BASE, ...initial })
  return (
    <div className="w-130">
      <PlanFields
        value={value}
        onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
        live
        savedUnknown={savedUnknown}
      />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/Plans/PlanFields',
  component: Stateful,
  args: { initial: {} },
  decorators: [
    seeded([
      [
        ['debts', 'list', { direction: 'owe' }],
        [DEBT_CARD, DEBT_INSTALLMENT]
      ]
    ])
  ]
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Save: Story = {}
export const PayOff: Story = { args: { initial: { kind: 'payoff', amount: null } } }
export const CushionInMonths: Story = {
  args: { initial: { kind: 'cushion', amount: null, cushionMonths: 3 } }
}
export const SavedLocked: Story = {
  args: { savedUnknown: 'Немає курсу: вкажіть його в «Як пораховано»' }
}
