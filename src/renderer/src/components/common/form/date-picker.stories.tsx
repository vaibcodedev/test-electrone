import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../record/record-mode'
import { DatePicker } from './date-picker'

const NOV_25 = new Date(2026, 10, 25, 14, 30).getTime()

const meta = {
  title: 'Common/Form/DatePicker',
  component: DatePicker,
  args: { value: NOV_25, onChange: () => undefined, className: 'w-56' }
} satisfies Meta<typeof DatePicker>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ withTime, initial }: { withTime?: boolean; initial: number | null }): ReactElement {
  const [value, setValue] = useState<number | null>(initial)
  return <DatePicker value={value} onChange={setValue} withTime={withTime} className="w-56" />
}

export const Playground: Story = {}
export const Empty: Story = { render: (): ReactElement => <Demo initial={null} /> }
export const WithTime: Story = { render: (): ReactElement => <Demo initial={NOV_25} withTime /> }
export const Invalid: Story = { args: { invalid: true } }
export const Small: Story = { args: { size: 'sm' } }
/** Days before `min` cannot be picked (an end date after the start). */
export const WithMin: Story = { args: { min: NOV_25 } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <DatePicker {...args} />
    </RecordMode>
  )
}
