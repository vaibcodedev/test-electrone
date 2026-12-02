import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Briefcase } from 'lucide-react'
import { RecordMode } from '../record/record-mode'
import { Combobox, type ComboboxOption } from './combobox'

const OPTIONS: ComboboxOption[] = [
  { value: 'a', label: 'Фінтех' },
  { value: 'b', label: 'Освіта' },
  { value: 'c', label: 'Електронна комерція' },
  { value: 'd', label: 'Медіа' }
]

const meta = {
  title: 'Common/Form/Combobox',
  component: Combobox,
  args: { value: null, options: OPTIONS, onChange: () => undefined, className: 'w-64' }
} satisfies Meta<typeof Combobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo({
  creatable,
  clearable
}: {
  creatable?: boolean
  clearable?: boolean
}): ReactElement {
  const [value, setValue] = useState<string | null>('b')
  const [options, setOptions] = useState(OPTIONS)
  return (
    <Combobox
      value={value}
      options={options}
      onChange={setValue}
      icon={Briefcase}
      creatable={creatable}
      clearable={clearable}
      onCreate={(label) => {
        setOptions((o) => [...o, { value: label, label }])
        setValue(label)
      }}
      className="w-64"
    />
  )
}

export const Playground: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo clearable /> }
export const Creatable: Story = { render: (): ReactElement => <Demo creatable /> }
export const Disabled: Story = { args: { value: 'a', disabled: true } }
export const Loading: Story = {
  args: { loading: true, options: [], onSearchChange: () => undefined }
}
export const ViewMode: Story = {
  args: { value: 'a' },
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <Combobox {...args} />
    </RecordMode>
  )
}
