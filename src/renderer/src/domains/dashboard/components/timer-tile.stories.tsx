import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TIMER } from '../dashboard.fixtures'
import { TimerTile } from './timer-tile'

const meta = {
  title: 'Domains/Dashboard/TimerTile',
  component: TimerTile,
  args: { timer: null, weekMinutes: 740 },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TimerTile>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Running: Story = { args: { timer: { ...TIMER, startedAt: Date.now() - 95 * 60_000 } } }
/** No time this week: said in words, not with a big «0 хв». */
export const NoTime: Story = { args: { weekMinutes: 0 } }
