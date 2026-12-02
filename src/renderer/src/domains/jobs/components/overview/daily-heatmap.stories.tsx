import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DailyHeatmap } from './daily-heatmap'
import { DAILY } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Overview/DailyHeatmap',
  component: DailyHeatmap,
  args: { boards: DAILY },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DailyHeatmap>

export default meta
type Story = StoryObj<typeof meta>

export const TwoBoards: Story = {}
export const OneBoard: Story = { args: { boards: DAILY.slice(0, 1) } }
/** No boards: draws nothing. */
export const None: Story = { args: { boards: [] } }
