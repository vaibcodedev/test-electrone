import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { LIVING_ROWS, MONTH } from '../finance.fixtures'
import { LivingOverview } from './living-overview'

const meta = {
  title: 'Domains/Finance/LivingOverview',
  component: LivingOverview,
  args: { month: MONTH },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LivingOverview>

export default meta
type Story = StoryObj<typeof meta>

export const WithLimits: Story = {
  decorators: [
    withSeed([
      [
        ['finance', 'living', { month: MONTH }],
        {
          month: MONTH,
          rows: LIVING_ROWS,
          budget: { UAH: 8000, USD: 100 },
          spent: { UAH: 7300, USD: 40 }
        }
      ]
    ])
  ]
}
/** No limits: the card renders nothing. */
export const NoLimits: Story = {}
