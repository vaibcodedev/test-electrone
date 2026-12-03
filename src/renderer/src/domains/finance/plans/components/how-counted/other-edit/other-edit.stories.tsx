import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { OtherEdit } from './other-edit'

const meta = {
  title: 'Domains/Finance/Plans/OtherSpendingEdit',
  component: OtherEdit,
  args: { f: FORECAST, settings: CONTEXT.settings },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof OtherEdit>

export default meta
type Story = StoryObj<typeof meta>

export const WithSpending: Story = {}
export const Nothing: Story = { args: { settings: { ...CONTEXT.settings, otherSpending: [] } } }
