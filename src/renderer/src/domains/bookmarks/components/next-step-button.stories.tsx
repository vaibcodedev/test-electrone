import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { NextStepButton } from './next-step-button'

const meta = {
  title: 'Domains/Bookmarks/NextStepButton',
  component: NextStepButton,
  args: { item: { status: 'queue' }, onSave: () => undefined },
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

export const Queue: Story = {}
export const InProgress: Story = { args: { item: { status: 'in_progress' } } }
export const Done: Story = { args: { item: { status: 'done' } } }
export const Dropped: Story = { args: { item: { status: 'dropped' } } }
