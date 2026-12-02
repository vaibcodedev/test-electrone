import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CountryCombobox } from './country-combobox'

const meta = {
  title: 'Common/Form/CountryCombobox',
  component: CountryCombobox,
  args: { value: '', onChange: () => undefined }
} satisfies Meta<typeof CountryCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ initial }: { initial: string }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="w-64">
      <CountryCombobox value={value} onChange={setValue} />
    </div>
  )
}

export const Empty: Story = { render: (): ReactElement => <Demo initial="" /> }
export const Chosen: Story = { render: (): ReactElement => <Demo initial="Польща" /> }
/** A free text from the old data stays selectable. */
export const LegacyValue: Story = { render: (): ReactElement => <Demo initial="Київщина" /> }
