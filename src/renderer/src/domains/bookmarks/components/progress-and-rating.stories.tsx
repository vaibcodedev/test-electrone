import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { ProgressAndRating } from './progress-and-rating'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Bookmarks/ProgressAndRating',
  component: ProgressAndRating,
  args: { item: { progress: 45, rating: 4, status: 'in_progress' }, onSave: noop },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProgressAndRating>

export default meta
type Story = StoryObj<typeof meta>

export const Editing: Story = {}
export const Viewing: Story = {
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: false, setEditing: noop }}>
        <Story />
      </RecordMode>
    )
  ]
}
/** Nothing set: reading shows nothing. */
export const ViewingEmpty: Story = {
  args: { item: { progress: 0, rating: 0, status: 'queue' } },
  decorators: Viewing.decorators
}
