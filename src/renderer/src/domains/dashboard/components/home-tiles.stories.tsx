import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QUICK_TILES } from '../model/quick-tiles'
import { QuickTiles } from './home-tiles'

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

export const TwoColumns: Story = {}
/** An odd last tile takes both columns: no hole is left. */
export const OddCount: Story = { args: { tiles: QUICK_TILES.slice(0, 3) } }
export const WideStrip: Story = {
  args: { wide: true },
  decorators: [
    (Story): ReactElement => (
      <div className="w-4xl">
        <Story />
      </div>
    )
  ]
}
