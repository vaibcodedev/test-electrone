import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MONTH, OVERVIEW } from '../finance.fixtures'
import { YearChart } from './year-chart'

const meta = {
  title: 'Domains/Finance/YearChart',
  component: YearChart,
  args: { month: MONTH },
  decorators: [
    (Story): ReactElement => (
      <div className="w-200">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof YearChart>

export default meta
type Story = StoryObj<typeof meta>

export const WithData: Story = {
  decorators: [withSeed([[['finance', 'overview', null], OVERVIEW]])]
}
export const NoData: Story = {}
