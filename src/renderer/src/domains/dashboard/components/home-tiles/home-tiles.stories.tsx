import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QUICK_TILES } from '../../model/quick-tiles'
import { QuickTiles } from './'

const meta = {
  title: 'Domains/Dashboard/QuickTiles',
  component: QuickTiles,
  args: { tiles: QUICK_TILES },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickTiles>

export default meta
type Story = StoryObj<typeof meta>

export const TwoColumns: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-md">
        <Story />
      </div>
    )
  ]
}
/** An odd last tile takes both columns: no hole is left. */
export const OddCount: Story = {
  args: { tiles: QUICK_TILES.slice(0, 3) },
  decorators: TwoColumns.decorators
}
/** Narrower than 24rem: one column, the labels stay readable. */
export const Narrow: Story = {}
/** From 56rem the strip puts every tile in one row. */
export const WideStrip: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-4xl">
        <Story />
      </div>
    )
  ]
}
