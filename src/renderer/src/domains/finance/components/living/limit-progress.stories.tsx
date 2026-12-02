import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIVING_ROWS } from '../finance.fixtures'
import { LimitProgress } from './limit-progress'

const meta = {
  title: 'Domains/Finance/LimitProgress',
  component: LimitProgress,
  args: { row: LIVING_ROWS[0] },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LimitProgress>

export default meta
type Story = StoryObj<typeof meta>

export const UnderLimit: Story = {}
export const OverLimit: Story = { args: { row: LIVING_ROWS[1] } }
export const Untouched: Story = { args: { row: { ...LIVING_ROWS[0], spent: 0 } } }
