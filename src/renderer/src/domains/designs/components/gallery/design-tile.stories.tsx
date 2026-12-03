import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMenuHost } from '@/components/common/record-menu'
import { DESIGN, DESIGN_BARE, DESIGN_HUGE, DESIGN_VIDEO } from '../designs.fixtures'
import { DesignTile } from './design-tile'

const meta = {
  title: 'Domains/Designs/DesignTile',
  component: DesignTile,
  args: { design: DESIGN, onOpen: () => undefined, onRemove: () => undefined, removing: false },
  decorators: [
    // One grid column (the gallery's grid starts at 220 px). Pictures of the data folder don't load here: the tile
    // shows its «no picture» placeholder.
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof DesignTile>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const Video: Story = { args: { design: DESIGN_VIDEO } }
/** An untitled screenshot without a file or palette. */
export const NearlyEmpty: Story = { args: { design: DESIGN_BARE } }
export const Huge: Story = { args: { design: DESIGN_HUGE } }
export const Removing: Story = { args: { removing: true } }
