import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StatTile } from './stat-tile'
import { EmptyValue } from './empty-value'

const meta = {
  title: 'Common/Data/EmptyValue',
  component: EmptyValue,
  args: { children: 'ще немає оплат' }
} satisfies Meta<typeof EmptyValue>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Inside a stat tile it resets the big display font; on an ink tile it takes `text-ink-muted`. */
export const InTiles: Story = {
  render: (args): ReactElement => (
    <div className="grid max-w-xl grid-cols-2 gap-3">
      <StatTile label="Дохід" value={<EmptyValue {...args} />} />
      <StatTile
        label="Дохід"
        tone="ink"
        value={<EmptyValue {...args} className="text-ink-muted" />}
      />
    </div>
  )
}
