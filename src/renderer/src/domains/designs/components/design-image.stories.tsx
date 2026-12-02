import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DesignImage } from './design-image'

const svg = (size: number): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#d95d39"/><circle cx="50%" cy="50%" r="${size / 3}" fill="#f4f1de"/></svg>`
  )}`

const meta = {
  title: 'Domains/Designs/DesignImage',
  component: DesignImage,
  args: { src: svg(600), alt: 'Макет', className: 'size-48 rounded-xl bg-surface' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignImage>

export default meta
type Story = StoryObj<typeof meta>

export const Large: Story = {}
/** A 16px favicon stays at its own size in the middle, not stretched. */
export const Small: Story = { args: { src: svg(16) } }
export const NoSource: Story = { args: { src: undefined } }
