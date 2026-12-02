import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { IncomeKind } from '@shared/domain/finance'
import { IncomeKindSelect } from './income-kind-select'

function Stateful({ initial }: { initial: IncomeKind }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="h-64 w-64">
      <IncomeKindSelect value={value} onChange={setValue} />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/IncomeKindSelect',
  component: Stateful,
  args: { initial: 'salary' }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Salary: Story = {}
export const Gift: Story = { args: { initial: 'gift' } }
