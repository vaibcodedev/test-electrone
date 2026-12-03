import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Table, TableBody } from '@/components/ui/table'
import { MONTH, REGULAR_ROWS, WEEKLY_ROWS } from '../finance.fixtures'
import { RegularRow } from './regular-row'

const meta = {
  title: 'Domains/Finance/RegularRow',
  component: RegularRow,
  args: { row: REGULAR_ROWS[1], month: MONTH, onEdit: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <Table className="w-200">
        <TableBody>
          <Story />
        </TableBody>
      </Table>
    )
  ]
} satisfies Meta<typeof RegularRow>

export default meta
type Story = StoryObj<typeof meta>

export const Expected: Story = {}
export const Received: Story = { args: { row: REGULAR_ROWS[0] } }
export const Weekly: Story = { args: { row: WEEKLY_ROWS[2] } }
export const WeeklyReceived: Story = { args: { row: WEEKLY_ROWS[0] } }
export const LongTitle: Story = {
  args: { row: { ...REGULAR_ROWS[1], title: 'Дуже довга назва регулярного доходу від клієнта' } }
}
