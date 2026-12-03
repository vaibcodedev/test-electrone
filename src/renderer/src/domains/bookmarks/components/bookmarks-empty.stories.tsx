import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BookmarksEmpty } from './bookmarks-empty'

const meta = {
  title: 'Domains/Bookmarks/BookmarksEmpty',
  component: BookmarksEmpty,
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-120 w-3xl flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BookmarksEmpty>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
