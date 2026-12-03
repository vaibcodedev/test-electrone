import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RunningBar } from './running-bar'
import { ACTIVE as RUNNING } from '../time-section.fixtures'

const meta = {
  title: 'Common/Record/Time/RunningBar',
  component: RunningBar,
  args: { running: RUNNING },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RunningBar>

export default meta
type Story = StoryObj<typeof meta>

export const Running: Story = {}
export const NoDescription: Story = { args: { running: { ...RUNNING, description: '' } } }
export const LongRunning: Story = {
  args: { running: { ...RUNNING, startedAt: Date.now() - (7 * 3600 + 12 * 60) * 1000 } }
}
