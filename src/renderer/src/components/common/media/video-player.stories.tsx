import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { VideoPlayer } from './video-player'

// A tiny public-domain clip would need a network or a bundled file; the catalogue shows the player
// without a source: paused state, big ▶ and the control bar (nothing to play).
const meta = {
  title: 'Common/Media/VideoPlayer',
  component: VideoPlayer,
  args: { src: undefined, className: 'aspect-video w-full' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-[36rem]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof VideoPlayer>

export default meta
type Story = StoryObj<typeof meta>

/** No source: paused, with the big ▶ and the bar. Keys with focus: Space/K, ←/→, M, F. */
export const Paused: Story = {}

export const Narrow: Story = { args: { className: 'aspect-video w-64' } }
