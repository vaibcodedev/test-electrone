import type { Meta, StoryObj } from '@storybook/react-vite'
import { INCOME, MONTH, REGULAR_ROWS, WEEKLY_ROWS } from '../finance.fixtures'
import { IncomeDialog } from './income-dialog'

const meta = {
  title: 'Domains/Finance/IncomeDialog',
  component: IncomeDialog,
  args: { open: true, onOpenChange: () => undefined, month: MONTH }
} satisfies Meta<typeof IncomeDialog>

export default meta
type Story = StoryObj<typeof meta>

export const NewOneOff: Story = {}
export const NewRegular: Story = { args: { initialMode: 'regular' } }
export const EditOneOff: Story = { args: { income: INCOME } }
export const EditRegular: Story = { args: { regular: REGULAR_ROWS[1] } }
export const EditWeekly: Story = { args: { regular: WEEKLY_ROWS[0] } }
export const EditBiweekly: Story = { args: { regular: { ...WEEKLY_ROWS[0], everyWeeks: 2 } } }
export const EditDaily: Story = {
  args: { regular: { ...WEEKLY_ROWS[0], period: 'day', weekdaysOnly: true } }
}
