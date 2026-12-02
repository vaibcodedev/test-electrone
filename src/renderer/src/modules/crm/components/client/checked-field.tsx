import { useId, useState, type ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { Input } from '@/components/ui/input'

/**
 * A contact saved on blur after a loose check (email, phone): a value that fails stays in the field with an error
 * and isn't saved. An old value is never re-checked unless it is edited (per-field patches).
 */
export function CheckedField({
  label,
  value,
  onSave,
  check,
  error,
  type,
  placeholder,
  maxLength
}: {
  label: string
  value: string
  onSave: (v: string) => void
  check: (v: string) => boolean
  error: string
  type: 'email' | 'tel'
  placeholder: string
  maxLength?: number
}): ReactElement {
  const [bad, setBad] = useState(false)
  const id = useId()
  return (
    <Field label={label} htmlFor={id} error={bad ? error : undefined}>
      <Input
        id={id}
        type={type}
        inputMode={type}
        defaultValue={value}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={bad || undefined}
        onChange={(e) => bad && setBad(!check(e.target.value))}
        onBlur={(e) => {
          const v = e.target.value.trim()
          if (!check(v)) return setBad(true)
          setBad(false)
          if (v !== value) onSave(v)
        }}
      />
    </Field>
  )
}
