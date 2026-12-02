import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DESIGN, DESIGN_BARE } from '../designs.fixtures'
import { DesignPreview } from './design-preview'

const meta = {
  title: 'Domains/Designs/DesignPreview',
  component: DesignPreview,
  args: { design: DESIGN, video: false, onOpenImage: () => undefined, onReplace: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignPreview>

export default meta
type Story = StoryObj<typeof meta>

export const Image: Story = {}
export const Video: Story = { args: { video: true } }
export const NoImage: Story = { args: { design: DESIGN_BARE } }
