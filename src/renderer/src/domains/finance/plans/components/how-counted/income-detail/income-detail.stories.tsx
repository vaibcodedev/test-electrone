import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FORECAST } from '../../plans.fixtures'
import { IncomeDetail } from './income-detail'

const meta = {
  title: 'Domains/Finance/Plans/IncomeDetail',
  component: IncomeDetail,
  args: { f: FORECAST, current: true },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IncomeDetail>

export default meta
type Story = StoryObj<typeof meta>

export const CurrentMonth: Story = {}
export const LaterMonth: Story = { args: { current: false } }
