import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { addMonths } from '@shared/domain/plans'
import { MONTH } from '../plans.fixtures'
import { MonthField } from './month-field'

function Stateful({ initial, label }: { initial: string; label: string }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="h-72 w-64">
      <MonthField
        id="month"
        value={value}
        onChange={setValue}
        min={MONTH}
        max={addMonths(MONTH, 60)}
        label={label}
      />
    </div>
  )
}

const meta = {
  title: 'Domains/Finance/Plans/MonthField',
  component: Stateful,
  args: { initial: addMonths(MONTH, 6), label: 'Термін' }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const CurrentMonth: Story = { args: { initial: MONTH, label: 'Початок' } }
