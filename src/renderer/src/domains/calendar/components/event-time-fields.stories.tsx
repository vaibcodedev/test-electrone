import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { blank, type FormState } from '../model/event-form'
import { EventTimeFields } from './event-time-fields'

function Stateful({
  initial,
  endBeforeStart
}: {
  initial: Partial<FormState>
  endBeforeStart: boolean
}): ReactElement {
  const [form, setForm] = useState<FormState>(() => ({ ...blank(new Date()), ...initial }))
  return (
    <div className="flex w-120 flex-col gap-3">
      <EventTimeFields form={form} setForm={setForm} endBeforeStart={endBeforeStart} />
    </div>
  )
}

const meta = {
  title: 'Domains/Calendar/EventTimeFields',
  component: Stateful,
  args: { initial: {}, endBeforeStart: false }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

const HOUR = 3_600_000
const START = new Date().setHours(10, 0, 0, 0)

export const Timed: Story = { args: { initial: { startAt: START, endAt: START + HOUR } } }
export const AllDay: Story = { args: { initial: { allDay: true } } }
export const EndBeforeStart: Story = {
  args: { initial: { startAt: START, endAt: START - HOUR }, endBeforeStart: true }
}
