import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ImportPreviewItem } from '../../model/import-preview'
import { ImportPreviewDialog } from './'

/** A small picture as a data URL: the story needs no file. */
const PICTURE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#d95d39"/></svg>'
  )

const item = (name: string): ImportPreviewItem => ({
  url: `${PICTURE}#${name}`,
  name,
  video: false,
  meta: '480 × 300 · SVG · 1 КБ'
})

/** «Додати картинку?» before a paste or picked files are imported. */
const meta = {
  title: 'Domains/Designs/ImportPreviewDialog',
  component: ImportPreviewDialog,
  args: {
    shown: { sources: [], previews: [item('clipboard.png')] },
    open: true,
    confirmLabel: 'Додати в галерею',
    onCancel: () => undefined,
    onConfirm: () => undefined
  }
} satisfies Meta<typeof ImportPreviewDialog>

export default meta
type Story = StoryObj<typeof meta>

export const One: Story = {}
export const Several: Story = {
  args: { shown: { sources: [], previews: ['a.png', 'b.png', 'c.png', 'd.png'].map(item) } }
}
export const Closed: Story = { args: { open: false } }
