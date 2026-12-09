import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RUN, RUN_FAILED } from '../../../dev.fixtures'
import { LogTerminal } from './'
import { floodBuffer, sampleBuffer } from './log-terminal.fixtures'
import { EMPTY_LOG } from '../../../model/log-rows'

const meta = {
  title: 'Domains/Dev/Project/LogTerminal',
  component: LogTerminal,
  args: {
    run: RUN,
    buffer: sampleBuffer(),
    load: 'ready',
    onRetry: () => undefined,
    onClear: () => undefined,
    onStop: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-80 w-4xl flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogTerminal>

export default meta
type Story = StoryObj<typeof meta>

/** Colours, a progress bar rewritten in place, an error on stderr, a long line. Ctrl+F searches, the tools are on the right. */
export const Running: Story = {}
export const Failed: Story = { args: { run: RUN_FAILED } }
export const Stopped: Story = { args: { run: { ...RUN_FAILED, status: 'exited', stopped: true } } }
/** The start was cut off: the header says «останні…». */
export const Cut: Story = { args: { buffer: { ...floodBuffer(300), capped: true } } }
export const Empty: Story = {
  args: { buffer: EMPTY_LOG, run: { ...RUN_FAILED, status: 'exited' } }
}
export const Waiting: Story = { args: { buffer: EMPTY_LOG } }
export const Loading: Story = { args: { buffer: EMPTY_LOG, load: 'loading' } }
export const LoadFailed: Story = { args: { buffer: EMPTY_LOG, load: 'failed' } }
