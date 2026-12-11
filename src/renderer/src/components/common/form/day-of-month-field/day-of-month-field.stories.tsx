import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DayOfMonthField } from './'

const meta = {
  title: 'Common/Form/DayOfMonthField',
  component: DayOfMonthField,
  args: { value: 5, onChange: () => undefined, className: 'w-56' }
} satisfies Meta<typeof DayOfMonthField>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ start }: { start: number | null }): ReactElement {
  const [day, setDay] = useState<number | null>(start)
  return (
    <div className="w-56">
      <DayOfMonthField value={day} onChange={setDay} />
    </div>
  )
}

export const Default: Story = { render: () => <Demo start={5} /> }
export const Empty: Story = { render: () => <Demo start={null} /> }
export const EndOfMonth: Story = { render: () => <Demo start={31} /> }
