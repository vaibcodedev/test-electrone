import type { Meta, StoryObj } from '@storybook/react-vite'
import { EXPENSE, MID_MONTH } from '../finance.fixtures'
import { ExpenseDialog } from './expense-dialog'

const meta = {
  title: 'Domains/Finance/ExpenseDialog',
  component: ExpenseDialog,
  args: { open: true, onOpenChange: () => undefined, defaultAt: MID_MONTH }
} satisfies Meta<typeof ExpenseDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Create: Story = {}
export const Edit: Story = { args: { expense: EXPENSE } }
