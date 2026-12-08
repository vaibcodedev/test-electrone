import { type ReactElement, useId, useState } from 'react'
import { Trash2 } from 'lucide-react'
import {
  RECURRENCES,
  type CalendarEvent,
  type EventInput,
  type Recurrence
} from '@shared/domain/calendar'
import { useApiMutation } from '@/api/query'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field } from '@/components/common/form/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ColorSwatches } from '@/components/common/form/color-swatches'
import { SubmitButton } from '@/components/common/form/submit-button'
import { NO_CHANGES } from '@/lib/form/edit-session'
import { FILL_REQUIRED } from '@/lib/form/form-validity'
import { cn } from '@/lib/utils'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import { PALETTE } from '@shared/colors'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import {
  blank,
  DEFAULT_COLOR,
  fromEvent,
  LIMITS,
  RECURRENCE_LABEL,
  REQUIRED,
  SWATCH_NAMES,
  type FormState
} from '../../model/event-form'
import { EventTimeFields } from '../event-time-fields'
import { ReminderFields } from '../reminder-fields'

/**
 * Create/edit dialog for calendar events.
 * `event` = edit mode; otherwise `date` pre-fills a new event.
 */
function EventDialogForm({
  open,
  onOpenChange,
  event,
  date
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  event?: CalendarEvent | null
  date?: Date | null
}): ReactElement {
  const [form, setForm] = useState<FormState>(() =>
    event ? fromEvent(event) : blank(date ?? new Date())
  )
  // An existing event as it was when the dialog opened: «Зберегти» stays off until the form differs from it.
  const [baseline] = useState(() => (event ? JSON.stringify(fromEvent(event)) : null))
  const create = useApiMutation('events', 'create', { successMessage: 'Подію додано' })
  const update = useApiMutation('events', 'update', { successMessage: 'Збережено' })
  const remove = useApiMutation('events', 'remove', {
    successMessage: 'Подію переміщено в кошик',
    trashUndo: 'event'
  })

  const linked = !!event?.sourceType
  const set = <K extends keyof FormState>(key: K, value: FormState[K]): void =>
    setForm((f) => ({ ...f, [key]: value }))
  const { startAt, endAt } = form
  const endBeforeStart = endAt !== null && startAt !== null && endAt < startAt
  const invalid = startAt === null || endBeforeStart
  const unchanged = !!event && baseline === JSON.stringify(form)
  // An empty title (required) or a field showing an error: «Додати» is off and Enter sends nothing (useFormGate).
  const {
    attach,
    reason: gateReason,
    attempted,
    submit
  } = useFormGate(open, create.isPending || update.isPending)
  const reason = gateReason ?? (unchanged ? NO_CHANGES : undefined)
  const reasonId = useId()
  // A colour outside the palette (older data) stays visible and chosen, first in the row.
  const swatches: readonly string[] =
    form.color && !(PALETTE as readonly string[]).includes(form.color)
      ? [form.color, ...PALETTE]
      : PALETTE

  const save = (): void => {
    // Enter can't be disabled like the button: a second submit while saving would create a duplicate.
    if (invalid || unchanged || startAt === null || create.isPending || update.isPending) return
    const input: EventInput = {
      title: form.title.trim(),
      description: form.description,
      allDay: form.allDay,
      startAt,
      endAt,
      remindMinutes: form.remind === 'none' ? null : Number(form.remind),
      remind2Minutes: form.remind2 === 'none' ? null : Number(form.remind2),
      recurrence: form.recurrence,
      color: form.color
    }
    const done = { onSuccess: () => onOpenChange(false) }
    // Synced events: the owning module controls the title.
    if (event)
      update.mutate(
        { id: event.id, patch: linked ? { ...input, title: event.title } : input },
        done
      )
    else create.mutate(input, done)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Never taller than the window: the fields scroll, the footer with «Зберегти» stays in view. */}
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-3xl p-6 sm:max-w-135">
        <DialogHeader>
          <DialogTitle className="font-display text-heading">
            {event ? 'Подія' : 'Нова подія'}
          </DialogTitle>
        </DialogHeader>
        <form
          ref={attach}
          className="group/form flex min-h-0 flex-col"
          onSubmit={(e) => submit(e, save)}
        >
          <FormAttemptContext.Provider value={attempted}>
            {/* Only the fields scroll; the footer sits below them, outside the scroll area. */}
            <DialogBody className="my-0 flex flex-1 flex-col gap-4">
              {linked ? (
                // The owning module controls the title: plain text, not a field that takes the cursor but no typing.
                <Field label="Назва">
                  <p className="text-lead font-medium wrap-anywhere">{form.title}</p>
                </Field>
              ) : (
                <Field label="Назва" htmlFor="event-title" required={REQUIRED.title}>
                  <Input
                    id="event-title"
                    autoFocus
                    value={form.title}
                    maxLength={LIMITS.title}
                    onChange={(e) => set('title', e.target.value)}
                    placeholder="Дзвінок, дедлайн, нагадування…"
                    className="h-11 text-lead"
                  />
                </Field>
              )}
              {linked && (
                <p className="-mt-2 rounded-xl bg-surface px-3 py-2 text-caption text-muted-foreground">
                  Створено з вакансії — час синхронізується з етапом співбесіди.
                </p>
              )}
              <EventTimeFields form={form} setForm={setForm} endBeforeStart={endBeforeStart} />
              <ReminderFields form={form} setForm={setForm} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Повтор">
                  <Select
                    value={form.recurrence}
                    onValueChange={(v) => set('recurrence', v as Recurrence)}
                  >
                    <SelectTrigger className="w-full rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RECURRENCES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {RECURRENCE_LABEL[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field label="Колір">
                <ColorSwatches
                  colors={swatches}
                  value={form.color ?? DEFAULT_COLOR}
                  onChange={(c) => set('color', c === DEFAULT_COLOR ? null : c)}
                  names={SWATCH_NAMES}
                />
              </Field>
              <Field
                label="Нотатки"
                htmlFor="event-notes"
                count={{ length: form.description.length, max: LIMITS.description }}
              >
                <Textarea
                  id="event-notes"
                  maxLength={LIMITS.description}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="Порядок денний, посилання на дзвінок"
                  // Grows with the text: one scroll for the whole dialog body, not a second one inside the field.
                  className="max-h-none"
                />
              </Field>
            </DialogBody>
            <DialogFooter className="items-center gap-2 pt-3 sm:justify-between">
              {/* An event of a vacancy stage is removed with the stage, not here (main refuses it). */}
              {event && !linked ? (
                <Button
                  type="button"
                  variant="ghost"
                  // Flush-left: the icon lines up with the fields above; hover tint is the only background.
                  className="-ml-3 text-muted-foreground hover:text-destructive"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(event.id, { onSuccess: () => onOpenChange(false) })}
                >
                  <Trash2 /> У кошик
                </Button>
              ) : (
                // Why «Додати» is off, as in every form dialog (FormDialog): a live region, always mounted.
                <p
                  id={reasonId}
                  aria-live="polite"
                  className={cn(
                    'text-caption text-muted-foreground',
                    reason === FILL_REQUIRED &&
                      'group-has-aria-invalid/form:hidden group-has-data-[invalid=true]/form:hidden'
                  )}
                >
                  {reason}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="button" variant="soft" onClick={() => onOpenChange(false)}>
                  Скасувати
                </Button>
                <SubmitButton
                  variant="lime"
                  reason={reason}
                  disabled={invalid}
                  aria-describedby={!event && reason ? reasonId : undefined}
                  pending={create.isPending || update.isPending}
                >
                  {event ? 'Зберегти' : 'Додати'}
                </SubmitButton>
              </div>
            </DialogFooter>
          </FormAttemptContext.Provider>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Created anew on each opening and for another event (freshOnOpen); a refetch of `event` while it is open keeps
 * what was typed.
 */
export const EventDialog = freshOnOpen(EventDialogForm, { identity: (p) => p.event?.id })
