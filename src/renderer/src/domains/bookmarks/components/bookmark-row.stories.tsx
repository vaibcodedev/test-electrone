import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOOKMARK, BOOKMARK_DONE, BOOKMARK_LONG, BOOKMARK_QUEUE } from '../bookmarks.fixtures'
import { BookmarkRow } from './bookmark-row'

const meta = {
  title: 'Domains/Bookmarks/BookmarkRow',
  component: BookmarkRow,
  args: { bookmark: BOOKMARK, active: false, onOpen: () => undefined },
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
export const Queue: Story = { args: { bookmark: BOOKMARK_QUEUE } }
export const Done: Story = { args: { bookmark: BOOKMARK_DONE } }
export const LongText: Story = { args: { bookmark: BOOKMARK_LONG } }
