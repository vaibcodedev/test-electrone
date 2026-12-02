import { useId, type ComponentProps, type ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form/field'

/**
 * Labelled autosaving text input in one line: the common Field, so the counter and the view-mode look match the
 * other fields. TextField when the input needs no own props (spellCheck, a mono font).
 */
export function InputField({
  label,
  value,
  onSave,
  maxLength,
  ...props
}: { label: string; value: string; onSave: (value: string) => void } & Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange'
>): ReactElement {
  const id = useId()
  const [draft, setDraft] = useAutosave(value, onSave)
  return (
    <Field label={label} htmlFor={id} count={{ length: draft.length, max: maxLength }}>
      <Input
        id={id}
        value={draft}
        maxLength={maxLength}
        onChange={(e) => setDraft(e.target.value)}
        {...props}
      />
    </Field>
  )
}
