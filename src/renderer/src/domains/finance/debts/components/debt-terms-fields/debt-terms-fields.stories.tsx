import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { DebtTermsValue } from '../../model/types'
import { DEBT_CARD, DEBT_INSTALLMENT, DEBT_PLAIN } from '../debts.fixtures'
import { DebtTermsFields } from './debt-terms-fields'

function Stateful({
  initial,
  isNew,
  firstEntryAt
}: {
  initial: DebtTermsValue
  isNew: boolean
  firstEntryAt: number | null
}): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="w-130">
      <DebtTermsFields
        value={value}
        onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
        isNew={isNew}
        firstEntryAt={firstEntryAt}
        live
      />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/Debts/DebtTermsFields',
  component: Stateful,
  args: { initial: DEBT_PLAIN, isNew: true, firstEntryAt: null }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const NewPlain: Story = {}
export const NewCard: Story = { args: { initial: DEBT_CARD } }
export const NewInstallment: Story = { args: { initial: DEBT_INSTALLMENT } }
/** A debt with history: the direction and currency are shown, not changed. */
export const WithHistory: Story = {
  args: { initial: DEBT_CARD, isNew: false, firstEntryAt: DEBT_CARD.startAt + 86_400_000 }
}
