import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ClientPatch } from '@shared/domain/crm'
import { ClientPlatformFields } from './client-platform-fields'
import { CLIENT } from '../crm.fixtures'

const meta = {
  title: 'Domains/Crm/Platform/ClientPlatformFields',
  component: ClientPlatformFields,
  args: { value: CLIENT, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClientPlatformFields>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState({ ...CLIENT, rating: null, totalSpent: null, hireRate: null })
  const apply = (p: Partial<ClientPatch>): void =>
    setValue((v) => ({ ...v, ...(p as Partial<typeof v>) }))
  return <ClientPlatformFields value={value} onChange={apply} currency="EUR" />
}

export const Filled: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
