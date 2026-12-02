import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { currentMonth, shiftMonth } from '@/lib/format/month'
import { MonthSwitcher } from './month-switcher'

function Stateful({ initial }: { initial: string }): ReactElement {
  const [month, setMonth] = useState(initial)
  return <MonthSwitcher month={month} onChange={setMonth} />
}

const meta = {
  title: 'Domains/Finance/MonthSwitcher',
  component: Stateful,
  args: { initial: currentMonth() }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const CurrentMonth: Story = {}
export const PastMonth: Story = { args: { initial: shiftMonth(currentMonth(), -3) } }
