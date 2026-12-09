import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RUN, RUN_FAILED } from '../../../dev.fixtures'
import { LogHeader } from './'

const meta = {
  title: 'Domains/Dev/Project/LogHeader',
  component: LogHeader,
  args: { run: RUN, lines: 1248, capped: false, onStop: () => undefined, children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl rounded-t-2xl bg-(--code-bg) text-(--code-fg)">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Running: Story = {}
export const Failed: Story = { args: { run: RUN_FAILED } }
export const Stopped: Story = { args: { run: { ...RUN_FAILED, status: 'exited', stopped: true } } }
export const Cut: Story = { args: { lines: 3000, capped: true } }
