import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../record/record-mode'
import { NumberField } from './number-field'

const meta = {
  title: 'Common/Form/NumberField',
  component: NumberField,
  args: { label: 'Ставка', value: 25, onCommit: () => undefined, unit: '$' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NumberField>

export default meta
type Story = StoryObj<typeof meta>

function Demo(props: {
  min?: number
  max?: number
  integer?: boolean
  unit?: string
}): ReactElement {
  const [value, setValue] = useState<number | null>(4.5)
  return <NumberField label="Оцінка" value={value} onCommit={setValue} {...props} />
}

export const Playground: Story = {}
export const Empty: Story = { args: { value: null, placeholder: '0' } }
/** Paste a number past the range: the reason appears and nothing is saved. */
export const WithRange: Story = { render: (): ReactElement => <Demo min={0} max={5} unit="★" /> }
export const IntegerOnly: Story = { render: (): ReactElement => <Demo integer min={0} max={100} /> }
export const WithHint: Story = { args: { hint: 'Погодинна ставка до податків' } }
export const WithError: Story = { args: { error: 'Ставка «від» більша за «до»' } }
export const Disabled: Story = { args: { disabled: true } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <NumberField {...args} />
    </RecordMode>
  )
}
