import type { ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { InlineTitle } from '@/components/common/record/inline-title'

export function AutoTitle({
  value,
  onSave,
  placeholder,
  maxLength
}: {
  value: string
  onSave: (value: string) => void
  placeholder?: string
  /** From the schema (limitsOf): typing stops where the server would reject. */
  maxLength?: number
}): ReactElement {
  const [draft, setDraft] = useAutosave(value, (v) => v.trim() && onSave(v.trim()))
  return (
    <InlineTitle
      value={draft}
      onChange={setDraft}
      placeholder={placeholder}
      maxLength={maxLength}
    />
  )
}
