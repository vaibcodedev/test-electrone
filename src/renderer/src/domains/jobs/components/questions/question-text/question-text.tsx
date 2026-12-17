import { useId, type ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { Textarea } from '@/components/ui/textarea'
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
  const id = useId()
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
