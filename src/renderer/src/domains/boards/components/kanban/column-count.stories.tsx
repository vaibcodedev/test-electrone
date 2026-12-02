import type { Meta, StoryObj } from '@storybook/react-vite'
import { COLUMNS, COLUMN_LIMITED } from '../boards.fixtures'
import { ColumnCount } from './column-count'

const meta = {
  title: 'Domains/Boards/ColumnCount',
  component: ColumnCount,
  args: { column: COLUMNS[1], count: 4 }
} satisfies Meta<typeof ColumnCount>

export default meta
type Story = StoryObj<typeof meta>

export const NoLimit: Story = {}
export const WithinLimit: Story = { args: { column: COLUMN_LIMITED, count: 2 } }
export const OverLimit: Story = { args: { column: COLUMN_LIMITED, count: 5 } }
export const BigNumbers: Story = {
  args: { column: { ...COLUMN_LIMITED, wipLimit: 999 }, count: 1200 }
}
/** A «Готово» column never shows a limit. */
export const DoneColumn: Story = { args: { column: { ...COLUMNS[3], wipLimit: 2 }, count: 12 } }
