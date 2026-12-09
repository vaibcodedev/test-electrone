import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { DatePicker } from '@/components/common/form/date-picker'
import type { FieldInputProps } from './credential-field-model'

/** A date (when it expires). */
export function DateInput({ field: f, id, draft, wide }: FieldInputProps<'date'>): ReactElement {
  const { values, set } = draft
  return (
    <Field label={f.label} htmlFor={id} className={wide}>
      <DatePicker
        id={id}
        value={(values[f.key] as number | null) ?? null}
        onChange={(v) => set(f.key, v)}
      />
    </Field>
  )
}
