import { useId, type ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Input } from '@/components/ui/input'
import { Field } from '../field'

/**
 * Labelled one-line text field that autosaves the record. In view mode the input renders as text
 * (CSS of the shared `Input`). `maxLength` comes from the schema (`limitsOf`); the counter next to the label comes
 * from the input itself (FieldControl).
 */
export function TextField({
  label,
  value,
  onSave,
  placeholder,
  className,
  inputClassName,
  spellCheck,
  maxLength
}: {
  label: string
  value: string
  onSave: (v: string) => void
  placeholder?: string
  className?: string
  /** The input's own look (a command in `font-mono`); `className` goes to the field around it. */
  inputClassName?: string
  spellCheck?: boolean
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
        spellCheck={spellCheck}
        className={inputClassName}
      />
    </Field>
  )
}
