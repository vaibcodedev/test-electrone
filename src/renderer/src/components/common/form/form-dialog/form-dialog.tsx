import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { NO_CHANGES } from '@/lib/form/edit-session'
import { FILL_REQUIRED } from '@/lib/form/form-validity'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { SubmitButton } from '../submit-button'
import { Badge } from '@/components/ui/badge'

/** Form values as one comparable string: key order is the order the dialog builds its payload in. */
const fingerprint = (values: unknown): string => JSON.stringify(values ?? null)

/**
 * Dialog with a form: title, optional description, fields, «Скасувати» + lime submit.
 * The submit is disabled — and Enter sends nothing — while a `required` field is empty or any field inside shows an
 * error (useFormGate reads the form itself: mark fields `Field required` from `requiredOf(schema)`), while the form
 * is `invalid` for a reason no field shows, while the request is `pending`, and — for a dialog that edits an existing
 * record (`values`) — until something differs from what it opened with. The reason is in the footer and in the
 * button's tooltip (docs/design-system.md → Формы).
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  submitLabel,
  cancelLabel = 'Скасувати',
  onSubmit,
  invalid = false,
  pending = false,
  invalidReason,
  values,
  className
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
  submitLabel: string
  cancelLabel?: string
  onSubmit: () => void | Promise<unknown>
  /**
   * Can't be sent for a reason the fields don't carry themselves (no project picked, a pair of dates). An empty
   * `required` field or a field showing an error blocks the submit without it.
   */
  invalid?: boolean
  /** The mutation is running. */
  pending?: boolean
  /**
   * Why the submit is disabled when no field shows it (an empty required name): «Вкажіть назву дошки».
   * Shown left of the buttons while `invalid` (docs/design-system.md → Кнопки). Without it the footer says
   * «Заповніть обов’язкові поля», and only while no field shows its own error.
   */
  invalidReason?: string
  /**
   * Editing an existing record: what the form would save (the same object `onSubmit` sends). The values it had when
   * the dialog opened are the baseline — while nothing differs, the submit is off with «Змін немає». Leave it out
   * in a dialog that creates something.
   */
  values?: unknown
  /** Width of the dialog, e.g. `sm:max-w-140`. */
  className?: string
}): ReactElement {
  const reasonId = useId()
  // The baseline is taken when the dialog opens (during render, docs/design-system.md → Сброс формы диалога).
  const [wasOpen, setWasOpen] = useState(open)
  const [baseline, setBaseline] = useState(() => (open ? fingerprint(values) : null))
  if (open !== wasOpen) {
    setWasOpen(open)
    setBaseline(open ? fingerprint(values) : null)
  }
  const unchanged = values !== undefined && baseline !== null && fingerprint(values) === baseline
  // Empty required fields and fields showing an error block the submit by themselves: read from the form.
  // One send per try: a second Enter before the first is over (or after it, while the dialog closes) sends nothing.
  const { attach, reason: gateReason, attempted, submit } = useFormGate(open, pending)
  const reason = invalid
    ? (invalidReason ?? gateReason ?? FILL_REQUIRED)
    : (gateReason ?? (unchanged ? NO_CHANGES : undefined))
  const blocked = invalid || !!gateReason || unchanged || pending
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('flex flex-col overflow-hidden sm:max-w-130', className)}
        // Radix focuses the first tabbable element: a form whose field comes a moment later (a list loaded from
        // Finance) had only «Скасувати» to land on. The first control of the form, else the dialog itself.
        onOpenAutoFocus={(e) => {
          const content = e.currentTarget
          if (!(content instanceof HTMLElement)) return
          e.preventDefault()
          const field = content.querySelector<HTMLElement>(
            '[data-slot=dialog-body] :is(input, textarea, button, [tabindex]):not(:disabled, [tabindex="-1"], [type=hidden])'
          )
          ;(field ?? content).focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-heading">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          ref={attach}
          className="group/form flex min-h-0 flex-col gap-6"
          onSubmit={(e) => submit(e, () => (blocked ? undefined : onSubmit()))}
        >
          <FormAttemptContext.Provider value={attempted}>
            <DialogBody>
              <FieldGroup className="gap-4">{children}</FieldGroup>
            </DialogBody>
          </FormAttemptContext.Provider>
          <DialogFooter>
            {/* Always mounted: a live region that appears together with its text is not announced. */}
            {/* min-w-0 + flex-1: a long reason («Заповніть: Кому винен, Залишок зараз») wraps beside the buttons
                instead of pushing past the dialog's left edge. */}
            <div id={reasonId} aria-live="polite" className="flex min-w-0 flex-1 self-center">
              {reason && (
                <Badge
                  variant="warn"
                  // The generic phrase steps aside once a field says what is wrong.
                  className={cn(
                    'h-auto rounded-lg text-left leading-snug whitespace-normal',
                    reason === FILL_REQUIRED &&
                      'group-has-aria-invalid/form:hidden group-has-data-[invalid=true]/form:hidden'
                  )}
                >
                  {reason}
                </Badge>
              )}
            </div>
            <Button type="button" variant="soft" onClick={() => onOpenChange(false)}>
              {cancelLabel}
            </Button>
            {/* The reason also on the button itself: reachable by Tab, not only read from the footer. */}
            <SubmitButton
              variant="lime"
              reason={reason || undefined}
              disabled={blocked}
              aria-describedby={reason ? reasonId : undefined}
            >
              {submitLabel}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
