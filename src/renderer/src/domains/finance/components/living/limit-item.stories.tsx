import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIVING_ROWS } from '../finance.fixtures'
import { LimitItem } from './limit-item'

const meta = {
  title: 'Domains/Finance/LimitItem',
  component: LimitItem,
  args: { row: LIVING_ROWS[0], onEdit: () => undefined, onRemove: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LimitItem>

export default meta
type Story = StoryObj<typeof meta>

export const UnderLimit: Story = {}
export const OverLimit: Story = { args: { row: LIVING_ROWS[1] } }
export const UsdWithOtherCurrencies: Story = { args: { row: LIVING_ROWS[2] } }
