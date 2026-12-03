import type { ReactElement } from 'react'
import { WORD_KINDS } from '@shared/domain/english'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { KIND_LABEL } from '../../../model/labels'
import {
  WORD_LIMITS,
  noEnter,
  oneLine,
  type WordForm,
  type SetField
} from '../../../model/word-form'
import { ExampleGrid } from '../example-grid'

export function WordFields({
  id,
  form,
  set
}: {
  id: string
  form: WordForm
  set: SetField
}): ReactElement {
  return (
    <>
      <Field label="Транскрипція" htmlFor={`${id}-tr`}>
        <Input
          id={`${id}-tr`}
          value={form.transcription}
          maxLength={WORD_LIMITS.transcription}
          onChange={(e) => set('transcription', e.target.value)}
          placeholder="Напр.: [ˈrəʊlaʊt]"
          className="max-w-xs"
        />
      </Field>
      {/* One line to start with, but a long translation wraps while reading instead of ending in «…». */}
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
      <Field label="Тип">
        <Segmented
          options={WORD_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          value={form.kind}
          onChange={(k) => set('kind', k)}
        />
      </Field>
      <ExampleGrid wide={!!form.exampleTranslation}>
        <Field label="Приклад" count={{ length: form.example.length, max: WORD_LIMITS.example }}>
          <Textarea
            value={form.example}
            maxLength={WORD_LIMITS.example}
            onChange={(e) => set('example', e.target.value)}
            placeholder="Речення, де ви це побачили"
          />
        </Field>
        <Field
          label="Переклад прикладу"
          count={{ length: form.exampleTranslation.length, max: WORD_LIMITS.exampleTranslation }}
        >
          <Textarea
            value={form.exampleTranslation}
            maxLength={WORD_LIMITS.exampleTranslation}
            onChange={(e) => set('exampleTranslation', e.target.value)}
            placeholder="Як це речення звучить українською"
          />
        </Field>
      </ExampleGrid>
      <Field label="Джерело" htmlFor={`${id}-context`}>
        <Textarea
          id={`${id}-context`}
          rows={1}
          value={form.context}
          maxLength={WORD_LIMITS.context}
          onKeyDown={noEnter}
          onChange={(e) => set('context', oneLine(e.target.value))}
          placeholder="Напр.: PR, документація, чат"
          className="min-h-9"
        />
      </Field>
    </>
  )
}
