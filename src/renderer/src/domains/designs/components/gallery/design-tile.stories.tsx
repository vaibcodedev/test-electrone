import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DESIGN, DESIGN_BARE, DESIGN_HUGE, DESIGN_VIDEO } from '../designs.fixtures'
import { DesignTile } from './design-tile'

const meta = {
  title: 'Domains/Designs/DesignTile',
  component: DesignTile,
  args: { design: DESIGN, onOpen: () => undefined, onRemove: () => undefined, removing: false },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignTile>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const Video: Story = { args: { design: DESIGN_VIDEO } }
export const NearlyEmpty: Story = { args: { design: DESIGN_BARE } }
export const Huge: Story = { args: { design: DESIGN_HUGE } }
export const Removing: Story = { args: { removing: true } }
