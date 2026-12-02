import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SegmentBar } from './segment-bar'

const meta = {
  title: 'Common/Data/SegmentBar',
  component: SegmentBar,
  args: { value: 2, total: 4, segments: 4, label: 'Готово 2 з 4' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SegmentBar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = { args: { value: 0 } }

export const Full: Story = { args: { value: 4 } }

/** Per item: filled exactly where the item is done. */
export const States: Story = {
  args: { states: [true, true, false, true, false], total: 5, value: 3 }
}

/** More than 12 items: one bar instead of segments. */
export const TooManyForSegments: Story = {
  args: { states: Array.from({ length: 20 }, (_, i) => i < 7), total: 20, value: 7 }
}

export const Tones: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col gap-3">
      <SegmentBar {...args} tone="lime" />
      <div className="rounded-2xl bg-lime p-3">
        <SegmentBar {...args} tone="ink" />
      </div>
      <div className="rounded-2xl bg-ink p-3">
        <SegmentBar {...args} tone="on-ink" />
      </div>
    </div>
  )
}
