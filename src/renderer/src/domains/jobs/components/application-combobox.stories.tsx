import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationCombobox } from './application-combobox'

const meta = {
  title: 'Domains/Jobs/ApplicationCombobox',
  component: ApplicationCombobox,
  args: { value: null, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ApplicationCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<string | null>(null)
  return <ApplicationCombobox value={value} onChange={setValue} />
}

export const Empty: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
