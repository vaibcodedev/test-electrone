import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MONTH, REGULAR_ROWS, WEEKLY_ROWS } from '../finance.fixtures'
import { RegularIncomeSection } from './regular-income-section'

const meta = {
  title: 'Domains/Finance/RegularIncomeSection',
  component: RegularIncomeSection,
  args: { month: MONTH, onEdit: () => undefined }
} satisfies Meta<typeof RegularIncomeSection>

export default meta
type Story = StoryObj<typeof meta>

const seeded = (rows: unknown[], all: unknown[]): ReturnType<typeof withSeed> =>
  withSeed([
    [['finance', 'regularIncomeMonth', { month: MONTH }], rows],
    [['finance', 'regularIncomes', null], all]
  ])

export const WithRows: Story = { decorators: [seeded(REGULAR_ROWS, REGULAR_ROWS)] }
export const WithSwitchedOff: Story = {
  decorators: [
    seeded(REGULAR_ROWS, [
      ...REGULAR_ROWS,
      { ...REGULAR_ROWS[0], id: 'r3', active: false, title: 'Старий контракт' }
    ])
  ]
}
/** A weekly income next to monthly ones: one row per occurrence, by date. */
export const WithWeekly: Story = {
  decorators: [
    seeded(
      [...REGULAR_ROWS, ...WEEKLY_ROWS].sort((a, b) => a.dueAt - b.dueAt),
      [...REGULAR_ROWS, WEEKLY_ROWS[0]]
    )
  ]
}
export const Empty: Story = { decorators: [seeded([], [])] }
