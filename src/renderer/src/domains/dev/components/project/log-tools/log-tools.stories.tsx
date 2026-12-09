import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LogTools } from './'

const meta = {
  title: 'Domains/Dev/Project/LogTools',
  component: LogTools,
  args: {
    searching: false,
    onSearchingChange: () => undefined,
    wrap: false,
    onWrapChange: () => undefined,
    numbers: false,
    onNumbersChange: () => undefined,
    empty: false,
    onCopy: () => undefined,
    onClear: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-fit rounded-xl bg-(--code-bg) p-3 text-(--code-fg)">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogTools>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Pressed: Story = { args: { searching: true, wrap: true, numbers: true } }
export const EmptyLog: Story = { args: { empty: true } }
