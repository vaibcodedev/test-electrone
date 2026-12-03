import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Bookmark } from '@shared/domain/bookmarks'
import { bindMenu, type RecordMenuBinding } from '@/components/common/record-menu'
import {
  BOOKMARK,
  BOOKMARK_DONE,
  BOOKMARK_LONG,
  BOOKMARK_PLAIN,
  BOOKMARK_QUEUE
} from '../bookmarks.fixtures'
import { bookmarkMenu } from '../model/menu'
import { BookmarkTile } from './bookmark-tile'

const noop = (): void => undefined
const tile = (bookmark: Bookmark): { bookmark: Bookmark; menu: RecordMenuBinding } => ({
  bookmark,
  menu: bindMenu(bookmarkMenu, bookmark, { onOpen: noop })
})

const meta = {
  title: 'Domains/Bookmarks/BookmarkTile',
  component: BookmarkTile,
  args: { ...tile(BOOKMARK), active: false, onOpen: noop, onOpenSite: noop },
  decorators: [
    // One grid column (the page's grid starts at 232 px).
    (Story): ReactElement => (
      <div className="h-67 w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BookmarkTile>

export default meta
type Story = StoryObj<typeof meta>

export const Reading: Story = {}
export const Active: Story = { args: { active: true } }
/** Not being read: no status, no progress — just the site. */
export const PlainLink: Story = { args: tile(BOOKMARK_PLAIN) }
export const Queue: Story = { args: tile(BOOKMARK_QUEUE) }
export const Done: Story = { args: tile(BOOKMARK_DONE) }
export const LongText: Story = { args: tile(BOOKMARK_LONG) }
/** The stored picture is gone: the site's colour instead of a broken image. */
export const MissingPicture: Story = {
  args: tile({ ...BOOKMARK, imagePath: 'files/gone.png' })
}
/** A picture (the site's or the person's): the media tile. */
export const WithPicture: Story = {
  args: tile({ ...BOOKMARK, imagePath: 'files/cover.png', imageCustom: true })
}
/** No address: «Додати посилання» in the bottom line. */
export const NoLink: Story = {
  args: tile({ ...BOOKMARK_PLAIN, id: 'b6', title: 'Без адреси', url: '', description: '' })
}
