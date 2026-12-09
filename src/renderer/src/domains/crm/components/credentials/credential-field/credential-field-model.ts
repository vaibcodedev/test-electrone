import type { CredentialDraft } from '../../../hooks/use-credential-draft'
import type { FormField } from '../../../model/credential-kinds'

/** What every input of a credential form field gets: its field, the form's draft and the field's state. */
export interface FieldInputProps<T extends FormField['type']> {
  field: Extract<FormField, { type: T }>
  id: string
  draft: CredentialDraft
  /** From the kind's schema (requiredOf): true or undefined, as the Field takes it. */
  required: true | undefined
  /** `col-span-2` for a wide field. */
  wide: string
  error: string | undefined
  autoFocus: boolean
}
