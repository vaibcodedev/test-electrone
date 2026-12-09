import type { ReactElement } from 'react'
import { SecretField } from '../secret-field'
import type { FieldInputProps } from './credential-field-model'

/** A password, key or 2FA secret: never shown back, «Очистити» for a stored one. */
export function SecretInput({
  field: f,
  id,
  draft,
  required,
  error
}: FieldInputProps<'secret'>): ReactElement {
  const { secrets, setSecrets, cleared, setCleared, stored, L } = draft
  return (
    <SecretField
      field={f}
      id={id}
      value={secrets[f.key] ?? ''}
      stored={stored(f.key)}
      cleared={cleared.has(f.key)}
      // A key that is stored already isn't asked for again.
      required={!!required && !stored(f.key)}
      max={L[f.key as keyof typeof L]}
      error={error}
      onChange={(v) => setSecrets((s) => ({ ...s, [f.key]: v }))}
      onClear={(clear) =>
        setCleared((c) => {
          const next = new Set(c)
          if (clear) next.add(f.key)
          else next.delete(f.key)
          return next
        })
      }
    />
  )
}
