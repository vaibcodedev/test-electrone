import type { Meta, StoryObj } from '@storybook/react-vite'
import { COLUMNS, COLUMN_LIMITED } from '../boards.fixtures'
import { ColumnLimitDialog } from './column-limit-dialog'

const meta = {
  title: 'Domains/Boards/ColumnLimitDialog',
  component: ColumnLimitDialog,
  args: { column: COLUMNS[1], open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof ColumnLimitDialog>

export default meta
type Story = StoryObj<typeof meta>

export const NoLimit: Story = {}
export const WithLimit: Story = { args: { column: COLUMN_LIMITED } }
