import { useId, useMemo, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { overLimitText } from '@/lib/form/limits'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { CharCount } from '../char-count'
import { useReportedCount, useRequiredMissing } from './use-field-state'
import { Field as UiField, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { FieldControlProvider } from '@/hooks/form/use-field-control'

/**
 * Labelled form field (shadcn Field + FieldLabel). With `htmlFor` the message under the control has an id the
 * control can point at with `aria-describedby`: `${htmlFor}-error` for the error, `${htmlFor}-hint` for the hint.
 */
export function Field({
  label,
  children,
  className,
  htmlFor,
  error: errorProp,
  hint,
  count,
  required,
  optional
}: {
  label: string
  children: ReactNode
  className?: string
  htmlFor?: string
  /**
   * Must be filled — pass `requiredOf(schema).<поле>`. The control `htmlFor` points at gets `required`: the form's
   * submit stays off until it is filled (useFormGate, FormDialog) and names it («Заповніть: Назва»). Left empty, the
   * field says so once it was left (blur) or the form tried to submit — never right on open.
   */
  required?: boolean
  /**
   * May stay empty: a quiet «(необов’язково)» after the label — the one way to say it (not in the label text, not as
   * a placeholder). Part of the label, so the field is still named «Нотатка (необов’язково)».
   */
  optional?: boolean
  /** Shown under the control in the destructive colour; the label stays the same. */
  error?: ReactNode
  /** Quiet explanation under the control (hidden while there is an error). */
  hint?: ReactNode
  /**
   * Character counter next to the label. Usually not needed: an Input / Textarea with maxLength whose id is
   * `htmlFor` reports its length itself (FieldControl). Shown while the field has focus and from 80% of the limit.
   */
  count?: { length: number; max?: number }
}): ReactElement {
  // View mode shows values, not validation: an error appears only while editing.
  const viewMode = useReadOnly()
  // A control without an id to point at still gets a name: the group is labelled instead. With htmlFor the
  // control itself is labelled, and naming the group too would give two elements the same label.
  const labelId = useId()
  // In view mode the control is text without that id (LinkInput, NumberInput): the label names the group.
  const forId = viewMode ? undefined : htmlFor
  const { shown, report } = useReportedCount(count)
  // A text stored before its limit was lowered: it opens and can be shortened, the field says why it won't save.
  const over =
    shown?.max && shown.length > shown.max ? overLimitText(shown.length, shown.max) : undefined
  const { box, missing, onBlur, onInput } = useRequiredMissing(required)
  // `||`: a caller's `cond && 'текст'` gives false, which is no error.
  const error = viewMode ? undefined : errorProp || over || missing
  const describedBy = forId && (error ? `${forId}-error` : hint ? `${forId}-hint` : undefined)
  const control = useMemo(
    () => ({ id: forId, describedBy, invalid: !!error, required, count: report }),
    [forId, describedBy, error, required, report]
  )
  return (
    <UiField
      ref={box}
      className={cn('min-w-0 gap-2', className)}
      data-invalid={error ? true : undefined}
      // Red only for being empty: the form's reason stays «Заповніть: …» (useFormGate).
      data-missing={error && error === missing ? true : undefined}
      aria-labelledby={forId ? undefined : labelId}
      onBlur={onBlur}
      onInput={onInput}
    >
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel id={labelId} htmlFor={forId}>
          {optional ? (
            // One inline run: FieldLabel is a flex row, and the mark as its own item stood 8px off and wrapped as
            // a second column.
            <span>
              {label} <span className="font-normal text-muted-foreground">(необов’язково)</span>
            </span>
          ) : (
            label
          )}
        </FieldLabel>
        {shown && !viewMode && <CharCount length={shown.length} max={shown.max} />}
      </div>
      <FieldControlProvider value={control}>{children}</FieldControlProvider>
      {error ? (
        <FieldError id={forId && `${forId}-error`} className="text-caption">
          {error}
        </FieldError>
      ) : (
        hint && (
          <FieldDescription id={forId && `${forId}-hint`} className="text-caption">
            {hint}
          </FieldDescription>
        )
      )}
    </UiField>
  )
}
