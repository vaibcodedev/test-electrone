import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LogView } from './log-view'

const meta = {
  title: 'Domains/Dev/Project/LogView',
  component: LogView,
  args: { runId: 'r1' },
  decorators: [
    (Story): ReactElement => (
      <div className="h-64 w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogView>

export default meta
type Story = StoryObj<typeof meta>

/** The log streams from the main process: without it the run's log is empty. */
export const Empty: Story = {}
