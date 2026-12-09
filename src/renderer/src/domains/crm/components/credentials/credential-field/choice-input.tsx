import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { Choice } from '@/components/common/form/choice'
import type { FieldInputProps } from './credential-field-model'

/** One of a few options: segments when there are two or three, else a select. */
export function ChoiceInput({
  field: f,
  id,
  draft,
  required,
  wide
}: FieldInputProps<'choice'>): ReactElement {
  const { values, set } = draft
  return (
    <Field label={f.label} htmlFor={id} required={required} className={wide}>
      {f.segmented ? (
        <Segmented
          className="w-fit"
          size="default"
          value={String(values[f.key] ?? f.options[0].value)}
          onChange={(v) => set(f.key, v)}
          options={f.options}
        />
      ) : (
        <Choice
          id={id}
          value={String(values[f.key] ?? '')}
          onChange={(v) => set(f.key, v)}
          options={f.options}
        />
      )}
    </Field>
  )
}
