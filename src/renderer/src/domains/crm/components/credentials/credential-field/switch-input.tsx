import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { Switch } from '@/components/ui/switch'
import type { FieldInputProps } from './credential-field-model'

/** A yes / no setting: the switch under its label, like any other field of the row. */
export function SwitchInput({
  field: f,
  id,
  draft,
  wide
}: FieldInputProps<'switch'>): ReactElement {
  const { values, set } = draft
  return (
    <Field label={f.label} htmlFor={id} className={wide}>
      <Switch id={id} checked={values[f.key] === true} onCheckedChange={(v) => set(f.key, v)} />
    </Field>
  )
}
