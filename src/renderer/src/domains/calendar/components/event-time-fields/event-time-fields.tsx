import type { Dispatch, ReactElement, SetStateAction } from 'react'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { DatePicker } from '@/components/common/form/date-picker'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { convert, type FormState } from '../../model/event-form'

/** «Увесь день», start and end of an event in its dialog. `endBeforeStart` — the end field shows the error. */
export function EventTimeFields({
  form,
  setForm,
  endBeforeStart
}: {
  form: Pick<FormState, 'allDay' | 'startAt' | 'endAt'>
  setForm: Dispatch<SetStateAction<FormState>>
  endBeforeStart: boolean
}): ReactElement {
  const { startAt, endAt } = form
  return (
    <>
      <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-2.5">
        <Label htmlFor="event-all-day" className="text-body text-foreground">
          Увесь день
        </Label>
        <Switch
          id="event-all-day"
          checked={form.allDay}
          onCheckedChange={(allDay) =>
            setForm((f) => ({
              ...f,
              allDay,
              startAt: convert(f.startAt, allDay),
              endAt: convert(f.endAt, allDay)
            }))
          }
        />
      </div>
      <FieldRow>
        <Field label="Початок">
          <DatePicker
            value={startAt}
            // Moving the start moves the end too, so the event keeps its length (like any calendar).
            onChange={(v) =>
              setForm((f) => ({
                ...f,
                startAt: v,
                endAt:
                  f.endAt !== null && f.startAt !== null && v !== null
                    ? f.endAt + (v - f.startAt)
                    : f.endAt
              }))
            }
            withTime={!form.allDay}
            clearable={false}
          />
        </Field>
        <Field
          label="Кінець"
          optional
          error={endBeforeStart ? 'Кінець раніше за початок — виправте дату' : undefined}
        >
          <DatePicker
            value={endAt}
            onChange={(v) => setForm((f) => ({ ...f, endAt: v }))}
            min={startAt}
            invalid={endBeforeStart}
            withTime={!form.allDay}
            placeholder="Не задано"
          />
        </Field>
      </FieldRow>
    </>
  )
}
