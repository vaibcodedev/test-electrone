import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RegularScheduleFields, type RegularScheduleValue } from './regular-schedule-fields'

const MONTHLY: RegularScheduleValue = {
  period: 'month',
  day: 5,
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  startedAt: null
}

function Stateful({ initial }: { initial: RegularScheduleValue }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="flex w-120 flex-col gap-4">
      <RegularScheduleFields
        id="sched"
        value={value}
        onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
        onDayValidity={() => undefined}
      />
    </div>
  )
}

/** When a regular income comes: a day of month, a weekday every N weeks, or every day. */
const meta = {
  title: 'Domains/Finance/RegularScheduleFields',
  component: Stateful,
  args: { initial: MONTHLY }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Monthly: Story = {}
export const Weekly: Story = { args: { initial: { ...MONTHLY, period: 'week', everyWeeks: 2 } } }
export const Daily: Story = { args: { initial: { ...MONTHLY, period: 'day', weekdaysOnly: true } } }
