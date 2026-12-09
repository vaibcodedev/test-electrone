import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { NOTE, NOTE_EMPTY, NOTE_LONG } from '../../notes.fixtures'
import { noteMenu } from '../../model/menu'
import { NoteRow } from './'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Notes/NoteRow',
  component: NoteRow,
  args: {
    note: NOTE,
    active: false,
    onOpen: noop,
    menu: bindMenu(noteMenu, NOTE, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NoteRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Active: Story = { args: { active: true } }
export const NearlyEmpty: Story = { args: { note: NOTE_EMPTY } }
export const LongText: Story = { args: { note: NOTE_LONG } }
/** An open row without text: the same words, on ink. */
export const NearlyEmptyActive: Story = { args: { note: NOTE_EMPTY, active: true } }
