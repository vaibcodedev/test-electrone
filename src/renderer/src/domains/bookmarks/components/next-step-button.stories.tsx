import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { NextStepButton } from './next-step-button'

const meta = {
  title: 'Domains/Bookmarks/NextStepButton',
  component: NextStepButton,
  args: { item: { status: 'queue', reading: true }, onSave: () => undefined },
  decorators: [
    // The button exists only while the record is read.
    (Story): ReactElement => (
      <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
        <Story />
      </RecordMode>
    )
  ]
} satisfies Meta<typeof NextStepButton>

export default meta
type Story = StoryObj<typeof meta>

/** A plain link: «Додати до читання». */
export const PlainLink: Story = { args: { item: { status: 'queue', reading: false } } }
export const Queue: Story = {}
export const InProgress: Story = { args: { item: { status: 'in_progress', reading: true } } }
export const Done: Story = { args: { item: { status: 'done', reading: true } } }
export const Dropped: Story = { args: { item: { status: 'dropped', reading: true } } }
