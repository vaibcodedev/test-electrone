import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MetricTrend } from './metric-trend'
import { metricTrend } from '../../model/series'
import { SERIES, UP, WEEK } from '../../review.fixtures'

const TREND = metricTrend(UP, SERIES, WEEK)

/** The mini-graph of a metric over the last weeks. */
const meta = {
  title: 'Domains/Review/MetricTrend',
  component: MetricTrend,
  args: { m: UP, trend: TREND! },
  decorators: [
    (Story): ReactElement => (
      <div className="w-60">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MetricTrend>

export default meta
type Story = StoryObj<typeof meta>

export const Trend: Story = {}
/** Fewer than two non-empty weeks: nothing is drawn. */
export const NoTrend: Story = {
  args: { trend: { points: [{ label: '23 лист.', value: 4 }], active: 0, summary: '' } }
}
