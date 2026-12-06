import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { toWordForm, type WordForm } from '../../../model/word-form'
import { RULE } from '../../english.fixtures'
import { RuleFields } from './rule-fields'

function Stateful({ initial, editing }: { initial: WordForm; editing: boolean }): ReactElement {
  const [form, setForm] = useState(initial)
  const set = <K extends keyof WordForm>(key: K, value: WordForm[K]): void =>
    setForm((f) => ({ ...f, [key]: value }))
  return (
    <RecordMode mode={{ editing, setEditing: () => undefined }}>
      <div className="flex w-120 flex-col gap-4">
        <RuleFields id="rule" form={form} set={set} />
      </div>
    </RecordMode>
  )
}

/** A grammar rule: the rule in short and the practice sentences with gaps. */
const meta = {
  title: 'Domains/English/RuleFields',
  component: Stateful,
  args: { initial: toWordForm(RULE), editing: true }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const View: Story = { args: { editing: false } }
