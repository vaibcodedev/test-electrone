import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MutedVideo } from './muted-video'

const meta = {
  title: 'Domains/Designs/MutedVideo',
  component: MutedVideo,
  args: { src: undefined, className: 'aspect-video w-72 rounded-xl bg-surface', play: 'auto' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MutedVideo>

export default meta
type Story = StoryObj<typeof meta>

export const Auto: Story = {}
export const Hover: Story = { args: { play: 'hover' } }
export const Still: Story = { args: { play: 'none' } }
