import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/components/ui/input'
import { EditableScope } from './editable-scope'
import { RecordMode } from './record-mode'

const meta = {
  title: 'Common/Record/EditableScope',
  component: EditableScope,
  args: { children: null }
} satisfies Meta<typeof EditableScope>

export default meta
type Story = StoryObj<typeof meta>

/** A record in view mode: its own field reads as text, a dialog or popover inside EditableScope stays editable. */
export const InsideViewMode: Story = {
  render: (): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <div className="flex w-72 flex-col gap-3">
        <Input aria-label="Поле запису" defaultValue="У записі: лише читання" />
        <EditableScope>
          <Input aria-label="Поле діалогу" defaultValue="У діалозі: можна правити" />
        </EditableScope>
      </div>
    </RecordMode>
  )
}
