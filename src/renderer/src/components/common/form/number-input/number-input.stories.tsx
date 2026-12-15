import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../../record/record-mode'
import { NumberInput } from './'

const meta = {
  title: 'Common/Form/NumberInput',
  component: NumberInput,
  args: { value: 3, onChange: () => undefined, className: 'w-40' }
} satisfies Meta<typeof NumberInput>

export default meta
type Story = StoryObj<typeof meta>

function Demo(props: {
  min?: number
  max?: number
  step?: number
  integer?: boolean
  allowEmpty?: boolean
}): ReactElement {
  const [value, setValue] = useState<number | null>(3)
  return <NumberInput value={value} onChange={setValue} className="w-40" {...props} />
}

export const Playground: Story = {}
/** Letters are refused; the value commits on blur or Enter, clamped to the range. */
export const Clamped: Story = { render: (): ReactElement => <Demo min={1} max={10} integer /> }
export const Step: Story = { render: (): ReactElement => <Demo min={0} max={5} step={0.5} /> }
export const AllowEmpty: Story = { render: (): ReactElement => <Demo allowEmpty /> }
/** A sum: the currency sign sits inside the input. */
export const WithCurrency: Story = { args: { currency: 'UAH' } }
export const Disabled: Story = { args: { disabled: true } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <NumberInput {...args} />
    </RecordMode>
  )
}
