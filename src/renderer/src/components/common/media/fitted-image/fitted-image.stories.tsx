import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FittedImage } from './'

const svg = (width: number, height = width): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#d95d39"/><circle cx="50%" cy="50%" r="${width / 3}" fill="#f4f1de"/></svg>`
  )}`

const meta = {
  title: 'Common/Media/FittedImage',
  component: FittedImage,
  args: { src: svg(600), alt: 'Макет', className: 'size-48 rounded-xl bg-surface' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FittedImage>

export default meta
type Story = StoryObj<typeof meta>

export const Large: Story = {}
/** Taller than wide: marked `data-tall`, here kept at its top. */
export const TallKeepsTop: Story = {
  args: {
    src: svg(200, 600),
    className: 'size-48 rounded-xl bg-surface object-cover data-tall:object-top'
  }
}
/** A 16px favicon stays at its own size in the middle, not stretched. */
export const Small: Story = { args: { src: svg(16) } }
export const NoSource: Story = { args: { src: undefined } }

/** The file is gone: the placeholder instead of a broken-image icon. */
export const FileMissing: Story = { args: { src: 'vault-file://missing/none.png' } }
