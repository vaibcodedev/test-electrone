import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { blank, type FormState } from '../model/event-form'
import { ReminderFields } from './reminder-fields'

function Stateful({ initial }: { initial: Partial<FormState> }): ReactElement {
  const [form, setForm] = useState<FormState>(() => ({ ...blank(new Date()), ...initial }))
  return (
    <div className="w-120">
      <ReminderFields form={form} setForm={setForm} />
    </div>
  )
}

const meta = {
  title: 'Domains/Calendar/ReminderFields',
  component: Stateful,
  args: { initial: {} }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const NoReminder: Story = {}
export const WithTwoReminders: Story = { args: { initial: { remind: '15', remind2: '1440' } } }
