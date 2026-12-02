import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIVING_ROWS, MONTH } from '../finance.fixtures'
import { QuickSpend } from './quick-spend'

const meta = {
  title: 'Domains/Finance/QuickSpend',
  component: QuickSpend,
  args: { month: MONTH, rows: LIVING_ROWS },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickSpend>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const SingleLimit: Story = { args: { rows: LIVING_ROWS.slice(0, 1) } }
