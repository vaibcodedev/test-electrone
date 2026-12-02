import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Calendar } from '../calendar'

const meta = { title: 'UI/Calendar', component: Calendar } satisfies Meta<typeof Calendar>

export default meta
type Story = StoryObj<typeof meta>

function SingleDate(): ReactElement {
  const [date, setDate] = useState<Date | undefined>(new Date(2026, 10, 25))
  return <Calendar mode="single" selected={date} onSelect={setDate} defaultMonth={date} />
}

export const Single: Story = { render: (): ReactElement => <SingleDate /> }

export const Dropdowns: Story = {
  args: { mode: 'single', captionLayout: 'dropdown', defaultMonth: new Date(2026, 10, 1) }
}
