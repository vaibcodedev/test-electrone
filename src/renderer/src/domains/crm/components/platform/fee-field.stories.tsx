import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FeeField } from './fee-field'

const meta = {
  title: 'Domains/Crm/Platform/FeeField',
  component: FeeField,
  args: { value: 10, onChange: () => undefined, platformDefault: 10, platformName: 'Upwork' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FeeField>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<number | null>(null)
  return <FeeField value={value} onChange={setValue} platformDefault={10} platformName="Upwork" />
}

export const WithDefault: Story = {}
export const NoPlatformDefault: Story = { args: { platformDefault: 0, value: null } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
