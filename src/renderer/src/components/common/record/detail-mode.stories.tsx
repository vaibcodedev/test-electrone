import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditHint, EditToggle } from './detail-mode'
import type { DetailMode } from './detail-mode-model'

const base: DetailMode = { editing: false, setEditing: () => undefined }
const cancel = (): Promise<boolean> => Promise.resolve(true)

const meta = {
  title: 'Common/Record/EditToggle',
  component: EditToggle,
  args: { mode: base }
} satisfies Meta<typeof EditToggle>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Editing: Story = { args: { mode: { ...base, editing: true, cancel } } }
/** Nothing to save yet: «Зберегти» is off with the reason in its tooltip. */
export const SaveBlocked: Story = {
  args: { mode: { ...base, editing: true, cancel, saveBlock: 'Змін немає' } }
}
export const NewRecord: Story = {
  args: { mode: { ...base, editing: true, fresh: true, cancel } }
}
/** An empty section in view mode says how to fill it. */
export const EmptyHint: Story = {
  render: (): ReactElement => <EditHint action="додати етап">Етапів ще немає.</EditHint>
}
