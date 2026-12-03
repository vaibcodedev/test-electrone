import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { IncomeEdit } from './income-edit'

const meta = {
  title: 'Domains/Finance/Plans/IncomeEdit',
  component: IncomeEdit,
  args: { f: FORECAST, settings: CONTEXT.settings },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IncomeEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Median: Story = {}
export const OwnSum: Story = {
  args: { settings: { ...CONTEXT.settings, incomeMode: 'own', incomeOwn: 60_000 } }
}
