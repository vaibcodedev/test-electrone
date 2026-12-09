import type { ReactElement } from 'react'
import { NumberField } from '@/components/common/form/number-field'
import type { FieldInputProps } from './credential-field-model'

/** A port: a whole number, the kind's default port as the placeholder. */
export function PortInput({ field: f, id, draft, wide }: FieldInputProps<'port'>): ReactElement {
  const { values, set, R } = draft
  return (
    <NumberField
      id={id}
      className={wide}
      label={f.label}
      integer
      live
      {...R[f.key as keyof typeof R]}
      placeholder={String(f.defaultPort(values))}
      value={(values[f.key] as number | null) ?? null}
      onCommit={(v) => set(f.key, v)}
    />
  )
}
