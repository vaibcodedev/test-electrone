import type { ReactElement } from 'react'
import { PairsField } from '../pairs-field'
import type { FieldInputProps } from './credential-field-model'

/** Name → value rows (an API key's extra fields). */
export function PairsInput({ id, draft }: FieldInputProps<'pairs'>): ReactElement {
  return <PairsField id={id} pairs={draft.pairs} onChange={draft.setPairs} />
}
