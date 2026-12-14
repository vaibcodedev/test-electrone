import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { inUah, MONTH } from '../../finance.fixtures'
import { ExpensesByCategory } from './'

const meta = {
  title: 'Domains/Finance/ExpensesByCategory',
  component: ExpensesByCategory,
  args: {
    month: MONTH,
    onAdd: () => undefined,
    rows: [
      { category: 'fun', money: inUah(0, 6100) },
      { category: 'software', money: inUah(120) },
      { category: 'hardware', money: inUah(85) },
      { category: 'transport', money: inUah(12, 1800) }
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
