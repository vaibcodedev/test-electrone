import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { BOOKMARK, BOOKMARK_PLAIN } from '../bookmarks.fixtures'
import { ReadingFields } from './reading-fields'

const meta = {
  title: 'Domains/Bookmarks/ReadingFields',
  component: ReadingFields,
  args: { item: BOOKMARK, onSave: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: true, setEditing: () => undefined }}>
        <div className="w-xl">
          <Story />
        </div>
      </RecordMode>
    )
  ]
} satisfies Meta<typeof ReadingFields>

export default meta
type Story = StoryObj<typeof meta>

export const Reading: Story = {}
/** Off: only the switch — no status, progress or rating. */
export const NotReading: Story = { args: { item: BOOKMARK_PLAIN } }
