import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { Textarea } from '@/components/ui/textarea'
import { OptionalFields, type OptionalField } from '@/components/common/record/optional-fields'
import { gapsSummary } from '../../../model/labels'
import { WORD_LIMITS, type WordForm, type SetField } from '../../../model/word-form'

/** A grammar rule: the rule in short and the practice sentences the trainer turns into fill-the-gap cards. */
export function RuleFields({
  id,
  form,
  set,
  notes
}: {
  id: string
  form: WordForm
  set: SetField
  /** The notes field shared with words (WordDetail). */
  notes?: OptionalField
}): ReactElement {
  return (
    <>
      <Field label="Правило" htmlFor={`${id}-rule`}>
        <Textarea
          id={`${id}-rule`}
          value={form.translation}
          maxLength={WORD_LIMITS.translation}
          onChange={(e) => set('translation', e.target.value)}
          placeholder="Коротко, коли і як вживається"
        />
      </Field>
      <Field label="Приклади" htmlFor={`${id}-examples`} hint={gapsSummary(form.example)}>
        <Textarea
          id={`${id}-examples`}
          value={form.example}
          maxLength={WORD_LIMITS.example}
          onChange={(e) => set('example', e.target.value)}
          placeholder="Yesterday I [went|go] home."
          className="min-h-28"
        />
      </Field>
      <OptionalFields fields={notes ? [notes] : []} />
    </>
  )
}
