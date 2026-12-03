import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK, BOOKMARK_PLAIN } from '../bookmarks.fixtures'
import { LinkPreview } from './link-preview'

const meta = {
  title: 'Domains/Bookmarks/LinkPreview',
  component: LinkPreview,
  args: { bookmark: BOOKMARK },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LinkPreview>

export default meta
type Story = StoryObj<typeof meta>

/** No picture from the site: a tint of the site's colour with its icon. */
export const NoPicture: Story = {}
export const OtherHost: Story = { args: { bookmark: BOOKMARK_PLAIN } }
/** The stored picture is gone: the same tint instead of a broken image. */
export const MissingFile: Story = {
  args: { bookmark: { ...BOOKMARK, imagePath: 'files/gone.png' } }
}
