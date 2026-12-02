import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/components/ui/input'
import { EditToggle } from './detail-mode'
import { RecordMode } from './record-mode'

const meta = {
  title: 'Common/Record/RecordMode',
  component: RecordMode,
  args: { mode: { editing: false, setEditing: () => undefined }, children: null }
} satisfies Meta<typeof RecordMode>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ startEditing }: { startEditing: boolean }): ReactElement {
  const [editing, setEditing] = useState(startEditing)
  const mode = { editing, setEditing }
  return (
    <RecordMode mode={mode}>
      <div className="flex w-80 flex-col gap-3">
        <EditToggle mode={mode} />
        <Input aria-label="Назва" defaultValue="Редизайн кабінету" />
      </div>
    </RecordMode>
  )
}

/** View mode: the field reads as text; «Редагувати» switches the whole subtree. */
export const View: Story = { render: (): ReactElement => <Demo startEditing={false} /> }
export const Edit: Story = { render: (): ReactElement => <Demo startEditing /> }
