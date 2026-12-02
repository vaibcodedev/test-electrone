import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DesignMedia } from './design-media'

const meta = {
  title: 'Domains/Designs/DesignMedia',
  component: DesignMedia,
  args: { path: 'designs/bloom.png', className: 'aspect-video w-72 rounded-xl' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignMedia>

export default meta
type Story = StoryObj<typeof meta>

/** Files live in the app's data folder, so the catalogue shows the empty frame of an image. */
export const Image: Story = {}
export const Video: Story = { args: { path: 'designs/transition.mp4' } }
export const NoFile: Story = { args: { path: null } }
