import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RUN } from '../../../dev.fixtures'
import { LogView } from './'

const meta = {
  title: 'Domains/Dev/Project/LogView',
  component: LogView,
  args: { run: RUN },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-72 w-3xl flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogView>

export default meta
type Story = StoryObj<typeof meta>

/** The log streams from the main process: without it the run's log is empty. */
export const Empty: Story = {}
