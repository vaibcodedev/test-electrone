import { useEffect, useId, useRef, type ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { useDetailMode, useReadOnly } from '@/components/common/record/detail-mode-model'
import { Textarea } from '@/components/ui/textarea'
import { DRAFTS } from '../../../model/constants'
import { QUESTION_L } from '../../../model/limits'

/**
 * The question itself: a heading while reading, a multi-line field while editing — in the same type, so «E»
 * doesn't make the text jump. Not InlineTitle: it clamps to 4 lines and folds line breaks, and questions
 * (with code, from a JSON import) are up to 5000 characters over several lines. Rendered inside DetailPane,
 * so it reads the pane's mode.
 */
export function QuestionText({
  value,
  onChange
}: {
  value: string
  onChange: (value: string) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const { fresh } = useDetailMode()
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const focused = useRef(false)
  // A new question opens focused (without scrolling the pane), its draft title selected to be typed over.
  useEffect(() => {
    if (!fresh || readOnly || focused.current || !field.current) return
    focused.current = true
    field.current.focus({ preventScroll: true })
    if (DRAFTS.includes(value)) field.current.select()
  }, [fresh, readOnly, value])
  const empty = !value.trim()
  if (readOnly)
    return (
      <h2 className="font-display py-1 text-headline leading-[1.1] whitespace-pre-line wrap-anywhere">
        {value || 'Питання'}
      </h2>
    )
  return (
    <Field
      label="Питання"
      htmlFor={id}
      count={{ length: value.length, max: QUESTION_L.question }}
      error={empty ? 'Впишіть питання — порожнє не збережеться' : undefined}
    >
      <Textarea
        ref={field}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={QUESTION_L.question}
        placeholder="Яке питання поставили?"
        aria-invalid={empty || undefined}
        className="font-display text-headline leading-[1.1]"
      />
    </Field>
  )
}
