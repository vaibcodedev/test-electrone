import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SecretField } from './secret-field'

const meta = {
  title: 'Domains/Crm/Credentials/SecretField',
  component: SecretField,
  args: {
    field: { key: 'secret', label: 'Пароль', type: 'secret' },
    id: 'secret',
    value: '',
    stored: false,
    cleared: false,
    onChange: () => undefined,
    onClear: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SecretField>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState('')
  return (
    <SecretField
      field={{ key: 'secret', label: 'Пароль', type: 'secret' }}
      id="s"
      value={value}
      stored={false}
      cleared={false}
      onChange={setValue}
      onClear={() => undefined}
    />
  )
}

export const Empty: Story = {}
export const Stored: Story = { args: { stored: true } }
export const Cleared: Story = { args: { stored: true, cleared: true } }
export const Required: Story = { args: { required: true, error: 'Обов’язкове поле' } }
export const Multiline: Story = {
  args: {
    field: { key: 'backupCodes', label: 'Резервні коди', type: 'secret', multiline: true }
  }
}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
