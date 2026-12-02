import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../record/record-mode'
import { Choice, type ChoiceOption } from './choice'

const OPTIONS: ChoiceOption<string>[] = [
  { value: 'idea', label: 'Ідея' },
  { value: 'work', label: 'В роботі' },
  { value: 'done', label: 'Готово' },
  { value: 'old', label: 'Стара позначка', disabled: true }
]

const meta = {
  title: 'Common/Form/Choice',
  component: Choice,
  args: { value: 'work', options: OPTIONS, onChange: () => undefined, className: 'w-64' }
} satisfies Meta<typeof Choice>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ none }: { none?: string }): ReactElement {
  const [value, setValue] = useState<string | null>(null)
  return (
    <Choice
      value={value}
      onChange={setValue}
      options={OPTIONS}
      none={none}
      placeholder="Оберіть статус"
      className="w-64"
    />
  )
}

export const Playground: Story = {}
export const Placeholder: Story = { render: (): ReactElement => <Demo /> }
export const WithNoneOption: Story = { render: (): ReactElement => <Demo none="Не вказано" /> }
export const Small: Story = { args: { size: 'sm' } }
/** View mode: the value is plain text, an empty value hides the whole field. */
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <Choice {...args} />
    </RecordMode>
  )
}
