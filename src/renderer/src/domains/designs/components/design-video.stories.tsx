import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DesignVideo } from './design-video'

const meta = {
  title: 'Domains/Designs/DesignVideo',
  component: DesignVideo,
  args: { src: undefined, className: 'aspect-video w-72 rounded-xl bg-surface', play: 'hover' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignVideo>

export default meta
type Story = StoryObj<typeof meta>

export const HoverTile: Story = {}
export const Controls: Story = { args: { play: 'controls' } }
export const Still: Story = { args: { play: 'none' } }
