import type { ReactElement } from 'react'
import { WORD_KINDS } from '@shared/domain/english'
import { Field } from '@/components/common/form/field'
import { Textarea } from '@/components/ui/textarea'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields, type OptionalField } from '@/components/common/record/optional-fields'
import { PropChip } from '@/components/common/record/prop-chip'
import { PropertyRow } from '@/components/common/record/property-row'
import { KIND_LABEL } from '../../../model/labels'
import {
  WORD_LIMITS,
  noEnter,
  oneLine,
  type WordForm,
  type SetField
} from '../../../model/word-form'
import { ExampleGrid } from '../example-grid'

/**
 * Layout B for a word: kind, transcription and where it turned up as chips under the term, the translation at full
 * width, the empty example, its translation and notes folded into «+ Приклад» buttons.
 */
export function WordFields({
  id,
  form,
  set,
  notes
}: {
  id: string
  form: WordForm
  set: SetField
  /** The notes field shared with grammar rules (WordDetail). */
  notes?: OptionalField
}): ReactElement {
  return (
    <>
      <PropertyRow>
        <ChoiceChip
          label="Тип"
          value={form.kind}
          onChange={(k) => set('kind', k)}
          options={WORD_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
        />
        <PropChip
          label="Транскрипція"
          value={form.transcription}
          onSave={(v) => set('transcription', v)}
          maxLength={WORD_LIMITS.transcription}
          placeholder="Напр.: [ˈrəʊlaʊt]"
        />
        <PropChip
          label="Де трапилось"
          value={form.context}
          onSave={(v) => set('context', oneLine(v))}
          maxLength={WORD_LIMITS.context}
          placeholder="Напр.: PR, документація, чат"
        />
      </PropertyRow>
      {/* One line to start with, but a long translation wraps instead of ending in «…». */}
      <Field label="Переклад" htmlFor={`${id}-translation`}>
        <Textarea
          id={`${id}-translation`}
          rows={1}
          value={form.translation}
          maxLength={WORD_LIMITS.translation}
          onKeyDown={noEnter}
          onChange={(e) => set('translation', oneLine(e.target.value))}
          placeholder="Як це українською"
          className="min-h-9"
        />
      </Field>
      <OptionalFields
        fields={[
          {
            id: 'example',
            label: 'Приклад',
            filled: !!form.example || !!form.exampleTranslation,
            content: (
              <ExampleGrid wide={!!form.exampleTranslation}>
                <Field
                  label="Приклад"
                  count={{ length: form.example.length, max: WORD_LIMITS.example }}
                >
                  <Textarea
                    value={form.example}
                    maxLength={WORD_LIMITS.example}
                    onChange={(e) => set('example', e.target.value)}
                    placeholder="Речення, де ви це побачили"
                  />
                </Field>
                <Field
                  label="Переклад прикладу"
                  count={{
                    length: form.exampleTranslation.length,
                    max: WORD_LIMITS.exampleTranslation
                  }}
                >
                  <Textarea
                    value={form.exampleTranslation}
                    maxLength={WORD_LIMITS.exampleTranslation}
                    onChange={(e) => set('exampleTranslation', e.target.value)}
                    placeholder="Як це речення звучить українською"
                  />
                </Field>
              </ExampleGrid>
            )
          },
          ...(notes ? [notes] : [])
        ]}
      />
    </>
  )
}
