import { useId, type ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Input } from '@/components/ui/input'
import { Field } from './field'

// Record editors take the link field from here with the text one.
export { LinkInput } from './link-input'

/**
 * Labelled one-line text field that autosaves the record. In view mode the input renders as text
 * (CSS of the shared `Input`). `maxLength` comes from the schema (`limitsOf`).
 */
export function TextField({
  label,
  value,
  onSave,
  placeholder,
  className,
  maxLength
}: {
  label: string
  value: string
  onSave: (v: string) => void
  placeholder?: string
  className?: string
  /** From the schema via limitsOf(): the input stops where the server would reject. */
  maxLength?: number
}): ReactElement {
  const [draft, setDraft] = useAutosave(value, onSave)
  const id = useId()
  return (
    <Field label={label} className={className} htmlFor={id}>
      <Input
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
      />
    </Field>
  )
}
