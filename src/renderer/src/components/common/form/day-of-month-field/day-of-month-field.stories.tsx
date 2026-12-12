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

function Demo({ start, size }: { start: number | null; size?: 'default' | 'touch' }): ReactElement {
  const [day, setDay] = useState<number | null>(start)
  return (
    <div className={size === 'touch' ? 'w-80' : 'w-56'}>
      <DayOfMonthField value={day} onChange={setDay} size={size} />
    </div>
  )
}

export const Default: Story = { render: () => <Demo start={5} /> }
export const Empty: Story = { render: () => <Demo start={null} /> }
export const EndOfMonth: Story = { render: () => <Demo start={31} /> }
/** The phone app: 44px trigger and days. */
export const Touch: Story = { render: () => <Demo start={20} size="touch" /> }
