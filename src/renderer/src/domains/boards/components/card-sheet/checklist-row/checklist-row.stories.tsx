import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { CARD_DETAILS } from '../../boards.fixtures'
import { ChecklistRow } from './checklist-row'

const meta = {
  title: 'Domains/Boards/ChecklistRow',
  component: ChecklistRow,
  args: {
    entry: CARD_DETAILS.checklist[2],
    onDone: () => undefined,
    onRename: () => undefined,
    onRemove: () => undefined
  }
} satisfies Meta<typeof ChecklistRow>

export default meta
type Story = StoryObj<typeof meta>

const inMode = (editing: boolean): NonNullable<Story['render']> =>
  function Render(args): ReactElement {
    return (
      <RecordMode mode={{ editing, setEditing: () => undefined }}>
        <ul className="w-96">
          <ChecklistRow {...args} />
        </ul>
      </RecordMode>
    )
  }

export const View: Story = { render: inMode(false) }
export const Done: Story = { args: { entry: CARD_DETAILS.checklist[0] }, render: inMode(false) }
export const Edit: Story = { render: inMode(true) }
