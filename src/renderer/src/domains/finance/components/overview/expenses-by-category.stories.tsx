import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MONTH } from '../finance.fixtures'
import { ExpensesByCategory } from './expenses-by-category'

const meta = {
  title: 'Domains/Finance/ExpensesByCategory',
  component: ExpensesByCategory,
  args: {
    month: MONTH,
    onAdd: () => undefined,
    rows: [
      { category: 'software', amount: 120, currency: 'USD' },
      { category: 'hardware', amount: 85, currency: 'USD' },
      { category: 'transport', amount: 1800, currency: 'UAH' },
      { category: 'fun', amount: 6100, currency: 'UAH' }
    ]
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExpensesByCategory>

export default meta
type Story = StoryObj<typeof meta>

export const WithExpenses: Story = {}
export const Empty: Story = { args: { rows: [] } }
export const Loading: Story = { args: { rows: undefined } }
