import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NOTE, NOTE_EMPTY } from '../notes.fixtures'
import { NoteDetail } from './note-detail'

const meta = {
  title: 'Domains/Notes/NoteDetail',
  component: NoteDetail,
  args: { note: NOTE, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-140 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NoteDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NearlyEmpty: Story = { args: { note: NOTE_EMPTY } }
