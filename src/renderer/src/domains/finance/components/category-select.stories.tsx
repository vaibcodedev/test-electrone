import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ExpenseCategory, ExpenseInputCategory } from '@shared/domain/finance'
import { CategorySelect } from './category-select'

function Stateful({
  initial,
  only
}: {
  initial: ExpenseInputCategory
  only?: readonly ExpenseCategory[]
}): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="h-72 w-64">
      <CategorySelect value={value} onChange={setValue} only={only} aria-label="Категорія" />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/CategorySelect',
  component: Stateful,
  args: { initial: 'software' }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const AllCategories: Story = {}
export const OnlyLimited: Story = { args: { initial: 'fun', only: ['fun', 'transport', 'health'] } }
