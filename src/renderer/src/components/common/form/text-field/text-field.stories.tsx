import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../../record/record-mode'
import { TextField } from './'

const meta = {
  title: 'Common/Form/TextField',
  component: TextField,
  args: { label: 'Компанія', value: 'Нова пошта', onSave: () => undefined, maxLength: 200 },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TextField>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'Назва компанії' } }
/** A command: its own font and no spell check, the field around it as usual. */
export const Command: Story = {
  args: {
    label: 'Команда встановлення',
    value: 'npm i @tanstack/react-query',
    spellCheck: false,
    inputClassName: 'font-mono'
  }
}
export const LongValue: Story = {
  args: { value: 'Дуже довга назва компанії, яка не вміщується в одне поле по ширині' }
}
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <TextField {...args} />
    </RecordMode>
  )
}
