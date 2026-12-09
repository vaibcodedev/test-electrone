import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import type { CredentialDraft } from '../../../hooks/use-credential-draft'
import type { FormField } from '../../../model/credential-kinds'
import type { FieldInputProps } from './credential-field-model'
import { ChoiceInput } from './choice-input'
import { DateInput } from './date-input'
import { PairsInput } from './pairs-input'
import { PortInput } from './port-input'
import { SecretInput } from './secret-input'
import { SwitchInput } from './switch-input'
import { TextInput } from './text-input'

/** The input of each kind of field: a new kind in FormField fails the type check here until it gets one. */
const INPUTS: { [T in FormField['type']]: (props: FieldInputProps<T>) => ReactElement } = {
  text: TextInput,
  url: TextInput,
  host: TextInput,
  port: PortInput,
  secret: SecretInput,
  choice: ChoiceInput,
  date: DateInput,
  switch: SwitchInput,
  pairs: PairsInput
}

/** One field of a credential's form, drawn by its kind (KIND_FORM). */
export function CredentialField({
  field,
  id,
  draft,
  autoFocus
}: {
  field: FormField
  id: string
  draft: CredentialDraft
  /** The name of a new access takes the cursor. */
  autoFocus: boolean
}): ReactElement {
  // The kind picks its own input: the cast only tells TypeScript the field is that input's kind.
  const Input = INPUTS[field.type] as (props: FieldInputProps<FormField['type']>) => ReactElement
  return (
    <Input
      field={field}
      id={id}
      draft={draft}
      required={draft.REQ[field.key]}
      wide={cn(field.wide && 'col-span-2')}
      error={draft.fieldError(field)}
      autoFocus={autoFocus}
    />
  )
}
