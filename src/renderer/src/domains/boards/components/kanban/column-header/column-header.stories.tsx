import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COLUMNS, COLUMN_LIMITED, NO_KANBAN_ACTIONS } from '../../boards.fixtures'
import { ColumnHeader } from './'

const meta = {
  title: 'Domains/Boards/ColumnHeader',
  component: ColumnHeader,
  args: { column: COLUMNS[1], count: 4, columns: COLUMNS, actions: NO_KANBAN_ACTIONS },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ColumnHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Regular: Story = {}
export const DoneColumn: Story = { args: { column: COLUMNS[3], count: 12 } }
export const Empty: Story = { args: { count: 0 } }
export const LongTitle: Story = {
  args: { column: { ...COLUMNS[1], title: 'Дуже довга назва колонки, що не вміщується' } }
}
export const WithinLimit: Story = { args: { column: COLUMN_LIMITED, count: 2 } }
export const OverLimit: Story = { args: { column: COLUMN_LIMITED, count: 3 } }
