import { type ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/form/field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { type FormField } from '../../../model/credential-kinds'

/** A secret field: typed in a password box (a key or codes — in a text area), «Видалити» drops the stored one. */
export function SecretField({
  field,
  id,
  value,
  stored,
  cleared,
  required,
  max,
  error,
  onChange,
  onClear
}: {
  field: Extract<FormField, { type: 'secret' }>
  id: string
  value: string
  stored: boolean
  cleared: boolean
  required?: boolean
  max?: number
  error?: string
  onChange: (value: string) => void
  onClear: (clear: boolean) => void
}): ReactElement {
  const hint = cleared ? (
    <>
      Буде видалено після збереження.{' '}
      <Button type="button" variant="link" className="text-caption" onClick={() => onClear(false)}>
        Залишити
      </Button>
    </>
  ) : stored ? (
    <>
      Збережено — залиште порожнім, щоб не змінювати.
      {!required && (
        <>
          {' '}
          <Button
            type="button"
            variant="link"
            className="text-caption"
            onClick={() => onClear(true)}
          >
            Видалити
          </Button>
        </>
      )}
    </>
  ) : (
    field.hint
  )
  return (
    <Field
      label={field.label}
      htmlFor={id}
      required={required}
      className={cn(field.wide && 'col-span-2')}
      hint={hint}
      error={error}
    >
      {field.multiline ? (
        <Textarea
          id={id}
          className="min-h-16 font-mono"
          spellCheck={false}
          maxLength={max}
          value={value}
          aria-invalid={!!error || undefined}
          placeholder={stored ? '••••••••' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <Input
          id={id}
          type="password"
          autoComplete="new-password"
          className="font-mono"
          maxLength={max}
          value={value}
          aria-invalid={!!error || undefined}
          placeholder={stored ? '••••••••' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  )
}
