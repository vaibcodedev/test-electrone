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
import { BookmarkRow } from './bookmark-row'

const noop = (): void => undefined
const row = (bookmark: Bookmark): { bookmark: Bookmark; menu: RecordMenuBinding } => ({
  bookmark,
  menu: bindMenu(bookmarkMenu, bookmark, { onOpen: noop })
})

const meta = {
  title: 'Domains/Bookmarks/BookmarkRow',
  component: BookmarkRow,
  args: { ...row(BOOKMARK), active: false, onOpen: noop, onOpenSite: noop },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BookmarkRow>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Active: Story = { args: { active: true } }
export const PlainLink: Story = { args: row(BOOKMARK_PLAIN) }
export const Queue: Story = { args: row(BOOKMARK_QUEUE) }
export const Done: Story = { args: row(BOOKMARK_DONE) }
export const LongText: Story = { args: row(BOOKMARK_LONG) }
