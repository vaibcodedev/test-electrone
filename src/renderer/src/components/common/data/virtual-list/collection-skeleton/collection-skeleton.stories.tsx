import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CollectionSkeleton } from './collection-skeleton'

const meta = {
  title: 'Common/Data/CollectionSkeleton',
  component: CollectionSkeleton,
  args: { shape: { rows: { height: 64, gap: 6 } } },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[28rem] overflow-hidden">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CollectionSkeleton>

export default meta
type Story = StoryObj<typeof meta>

/** VirtualList rows of the list's own height. */
export const Rows: Story = {}

/** VirtualGrid tiles: the text tile of notes and ideas (columns from 248 px, 180 px high). */
export const Tiles: Story = {
  args: { shape: { tiles: { minColumnWidth: 248, rowHeight: 180, gap: 12 } } }
}

/** Beside an open record the grid stands in one column. */
export const Stacked: Story = {
  args: { shape: { tiles: { minColumnWidth: 248, rowHeight: 180, gap: 12, stacked: true } } }
}
