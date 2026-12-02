import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK, BOOKMARK_DONE, BOOKMARK_QUEUE } from '../bookmarks.fixtures'
import { BookmarkDetail } from './bookmark-detail'

const meta = {
  title: 'Domains/Bookmarks/BookmarkDetail',
  component: BookmarkDetail,
  args: { item: BOOKMARK, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BookmarkDetail>

export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {}
export const Queue: Story = { args: { item: BOOKMARK_QUEUE } }
export const Done: Story = { args: { item: BOOKMARK_DONE } }
