import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientCombobox } from './client-combobox'

const meta = {
  title: 'Domains/Crm/Client/ClientCombobox',
  component: ClientCombobox,
  args: { value: null, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClientCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<string | null>('c1')
  return (
    <ClientCombobox
      value={value}
      currentName="Northwind Studio"
      onChange={(c) => setValue(c?.id ?? null)}
    />
  )
}

export const Empty: Story = {}
export const WithValue: Story = { render: (): ReactElement => <Demo /> }
