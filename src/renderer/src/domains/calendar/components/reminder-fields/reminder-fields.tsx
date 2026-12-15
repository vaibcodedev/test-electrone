import type { Dispatch, ReactElement, SetStateAction } from 'react'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { REMINDERS, SECOND_REMINDERS, type FormState } from '../../model/event-form'

/** The event's reminders: the first one, and a second one while there is a first. */
export function ReminderFields({
  form,
  setForm
}: {
  form: Pick<FormState, 'remind' | 'remind2'>
  setForm: Dispatch<SetStateAction<FormState>>
}): ReactElement {
  return (
    <FieldRow>
      <Field label="Нагадування">
        {/* No first reminder → no second one either. */}
        <Select
          value={form.remind}
          onValueChange={(v) =>
            setForm((f) => ({
              ...f,
              remind: v,
              remind2: v === 'none' ? 'none' : f.remind2
            }))
          }
        >
          <SelectTrigger className="w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REMINDERS.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {/* An old event may hold a second reminder without a first one: it stays visible until cleared. */}
      {(form.remind !== 'none' || form.remind2 !== 'none') && (
        <Field label="Друге нагадування">
          <Select
            value={form.remind2}
            onValueChange={(v) => setForm((f) => ({ ...f, remind2: v }))}
          >
            <SelectTrigger className="w-full rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SECOND_REMINDERS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    </FieldRow>
  )
}
