import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, RUN, RUN_FAILED } from '../../dev.fixtures'
import { LogsPanel } from './logs-panel'

const meta = {
  title: 'Domains/Dev/Project/LogsPanel',
  component: LogsPanel,
  args: { runs: [RUN, RUN_FAILED], projects: [PROJECT] },
  decorators: [
    (Story): ReactElement => (
      <div className="w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogsPanel>

export default meta
type Story = StoryObj<typeof meta>

export const TwoRuns: Story = {}
export const OneRun: Story = { args: { runs: [RUN] } }
