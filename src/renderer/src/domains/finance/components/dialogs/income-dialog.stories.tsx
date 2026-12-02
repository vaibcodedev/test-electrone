import type { Meta, StoryObj } from '@storybook/react-vite'
import { INCOME, MONTH, REGULAR_ROWS } from '../finance.fixtures'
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
