import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FORMS, rulesOf, type Draft, type FieldSpec } from '../../model/forms'
import { SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { OpField } from './op-field'

const ctx = { snapshot: SAMPLE_SNAPSHOT, now: Date.now() }
const fieldOf = (op: keyof typeof FORMS, name: string): FieldSpec =>
  FORMS[op].fields(ctx).find((f) => f.name === name) ?? FORMS[op].fields(ctx)[0]

function Demo({ op, name }: { op: keyof typeof FORMS; name: string }): ReactElement {
  const [draft, setDraft] = useState<Draft>(() => FORMS[op].initial(ctx))
  return (
    <OpField
      field={fieldOf(op, name)}
      id="demo"
      draft={draft}
      ctx={ctx}
      rules={rulesOf(op)}
      onChange={(n, v) => setDraft((d) => ({ ...d, [n]: v }))}
    />
  )
}

const meta = {
  title: 'Mobile/OpField',
  component: OpField,
  args: {
    field: fieldOf('idea.create', 'title'),
    id: 'demo',
    draft: { title: '' },
    ctx,
    rules: rulesOf('idea.create'),
    onChange: (): void => undefined
  }
} satisfies Meta<typeof OpField>

export default meta
type Story = StoryObj<typeof meta>

export const Text: Story = { render: (): ReactElement => <Demo op="idea.create" name="title" /> }
export const Email: Story = { render: (): ReactElement => <Demo op="client.create" name="email" /> }
export const Sum: Story = { render: (): ReactElement => <Demo op="expense.create" name="amount" /> }
export const Currency: Story = {
  render: (): ReactElement => <Demo op="expense.create" name="currency" />
}
export const Category: Story = {
  render: (): ReactElement => <Demo op="expense.create" name="category" />
}
export const Day: Story = { render: (): ReactElement => <Demo op="expense.create" name="at" /> }
export const Month: Story = {
  render: (): ReactElement => <Demo op="plan.create" name="deadline" />
}
export const Toggle: Story = {
  render: (): ReactElement => <Demo op="claude.create" name="works" />
}
/** A choice whose line under it follows the value (the debt's kind). */
export const HintOfChoice: Story = {
  render: (): ReactElement => <Demo op="debt.create" name="kind" />
}
export const ToggleWithHint: Story = {
  render: (): ReactElement => <Demo op="debt.create" name="startPaid" />
}

/** Days of a weekly repeat (a card's «Редагувати»): several at once, the last one stays. */
function WeekdaysDemo(): ReactElement {
  const [draft, setDraft] = useState<Draft>({ repeatFreq: 'weekly', repeatDays: '1,4' })
  return (
    <OpField
      field={{ name: 'repeatDays', label: 'Дні тижня', kind: 'weekdays' }}
      id="demo"
      draft={draft}
      ctx={ctx}
      rules={rulesOf('card.update')}
      onChange={(n, v) => setDraft((d) => ({ ...d, [n]: v }))}
    />
  )
}

export const Weekdays: Story = { render: (): ReactElement => <WeekdaysDemo /> }
