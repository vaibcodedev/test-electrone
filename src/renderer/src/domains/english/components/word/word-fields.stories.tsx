import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { toWordForm, type WordForm } from '../../model/word-form'
import { RULE, WORD } from '../english.fixtures'
import { RuleFields } from './rule-fields'
import { WordFields } from './word-fields'

function Stateful({
  initial,
  rule,
  editing
}: {
  initial: WordForm
  rule: boolean
  editing: boolean
}): ReactElement {
  const [form, setForm] = useState(initial)
  const set = <K extends keyof WordForm>(key: K, value: WordForm[K]): void =>
    setForm((f) => ({ ...f, [key]: value }))
  return (
    <RecordMode mode={{ editing, setEditing: () => undefined }}>
      <div className="flex w-120 flex-col gap-4">
        {rule ? (
          <RuleFields id="rule" form={form} set={set} />
        ) : (
          <WordFields id="word" form={form} set={set} />
        )}
      </div>
    </RecordMode>
  )
}

const meta = {
  title: 'Domains/English/WordFields',
  component: Stateful,
  args: { initial: toWordForm(WORD), rule: false, editing: true }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const WordEdit: Story = {}
export const WordView: Story = { args: { editing: false } }
export const RuleEdit: Story = { args: { initial: toWordForm(RULE), rule: true } }
export const RuleView: Story = { args: { initial: toWordForm(RULE), rule: true, editing: false } }
