import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/common/form/field'
import { cn } from '@/lib/utils'

/** Labelled autosaving textarea with a character counter (limit from the schema). */
export function TextareaBlock({
  label,
  value,
  onSave,
  maxLength,
  hint,
  className,
  ...props
}: {
  label: string
  value: string
  onSave: (value: string) => void
  maxLength?: number
  hint?: ReactNode
} & Omit<ComponentProps<typeof Textarea>, 'value' | 'onChange' | 'maxLength'>): ReactElement {
  const id = useId()
  const [draft, setDraft] = useAutosave(value, onSave)
  return (
    <Field label={label} htmlFor={id} hint={hint} count={{ length: draft.length, max: maxLength }}>
      <Textarea
        id={id}
        rows={1}
        value={draft}
        maxLength={maxLength}
        onChange={(e) => setDraft(e.target.value)}
        {...props}
        className={cn('min-h-9 px-3 py-2', className)}
      />
    </Field>
  )
}
