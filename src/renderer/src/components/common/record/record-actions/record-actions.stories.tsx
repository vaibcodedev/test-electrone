import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '@/components/ui/badge'
import type { DetailMode } from '../detail-mode-model'
import { BackLink } from '../back-link'
import { RecordActions } from './'

const view: DetailMode = { editing: false, setEditing: () => undefined }
const edit: DetailMode = { ...view, editing: true, cancel: () => Promise.resolve(true) }

const meta = {
  title: 'Common/Record/RecordActions',
  component: RecordActions,
  args: {
    entity: { type: 'idea', id: 'i1' },
    mode: view,
    onDelete: () => undefined,
    onClose: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-176 rounded-2xl border bg-card p-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RecordActions>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Editing: Story = { args: { mode: edit } }
export const WithExtras: Story = { args: { extra: <Badge variant="soft">В роботі</Badge> } }
/** The trash asks first when the record has dependants (a whole board). */
export const ConfirmDelete: Story = {
  args: {
    deleteConfirm: { title: 'Перемістити дошку в кошик?', description: 'Картки теж зникнуть.' }
  }
}
/** A record that is a page of its own: no ✕ and no trash. */
export const PageRecord: Story = { args: { onClose: undefined, onDelete: undefined } }

/**
 * The way back in a tight row (a record page at 960 with the AI chat): first the parent record goes, then the word —
 * the arrow stays, its name in the tooltip.
 */
export const NarrowWithBack: Story = {
  args: {
    mode: edit,
    back: (
      <BackLink
        to="/clients?tab=projects"
        label="Проєкти"
        trail={{ to: '/clients/c1', label: 'ТОВ «Дуже довга назва клієнта»' }}
      />
    )
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
}
