import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressLine } from './progress-line'

const meta = {
  title: 'Common/Data/ProgressLine',
  component: ProgressLine,
  args: { value: 3, total: 5 },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProgressLine>

export default meta
type Story = StoryObj<typeof meta>

/** Up to 12 whole steps: one segment per step. */
export const Segmented: Story = {}

/** A checklist: each segment is filled exactly where its item is done. */
export const FromStates: Story = { args: { states: [true, false, true, true, false], value: 3 } }

/** More than 12 steps, or `continuous` amounts (hours, money): one bar. */
export const Continuous: Story = {
  args: { value: 6.5, total: 10, continuous: true, label: 'Витрачено 6,5 з 10 год' }
}

export const LongList: Story = { args: { value: 18, total: 40 } }

/** Spending past the limit: the bar stops at 100%, the excess goes into `warn`. */
export const Warn: Story = {
  args: { value: 1300, total: 1000, continuous: true, tone: 'warn', warn: 'перевитрата 300 $' }
}

export const OnInk: Story = {
  render: (args): ReactElement => (
    <div className="rounded-3xl bg-ink p-4 text-ink-foreground">
      <ProgressLine {...args} tone="ink" />
    </div>
  )
}

/** `wrapLabel`: a long caption wraps instead of «…». */
export const WrappedLabel: Story = {
  args: {
    wrapLabel: true,
    continuous: true,
    value: 40,
    total: 100,
    label: 'Витрачено 12 400 000 UAH з 31 000 000 UAH за цей місяць'
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-48">
        <Story />
      </div>
    )
  ]
}
