import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/form/field'
import { Input } from '@/components/ui/input'
import type { FieldInputProps } from './credential-field-model'

/** One line of text: a name, a login (mono), a link or a host (mono). */
export function TextInput({
  field: f,
  id,
  draft,
  required,
  wide,
  error,
  autoFocus
}: FieldInputProps<'text'> | FieldInputProps<'url'> | FieldInputProps<'host'>): ReactElement {
  const { values, set, L } = draft
  return (
    <Field label={f.label} htmlFor={id} required={required} className={wide} error={error}>
      <Input
        id={id}
        type={f.type === 'url' ? 'url' : 'text'}
        autoFocus={autoFocus}
        className={cn(f.type === 'text' && f.mono && 'font-mono', f.type === 'host' && 'font-mono')}
        spellCheck={f.type === 'text' && !f.mono}
        value={String(values[f.key] ?? '')}
        maxLength={L[f.key as keyof typeof L]}
        aria-invalid={!!error || undefined}
        placeholder={'placeholder' in f ? f.placeholder : undefined}
        onChange={(e) => set(f.key, e.target.value)}
      />
    </Field>
  )
}
