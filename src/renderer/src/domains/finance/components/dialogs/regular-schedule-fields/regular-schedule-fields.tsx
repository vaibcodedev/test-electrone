import type { ReactElement } from 'react'
import { regularIncomeInputSchema, WEEKDAYS, type RegularPeriod } from '@shared/domain/finance'
import { rangesOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { Choice } from '@/components/common/form/choice'
import { DatePicker } from '@/components/common/form/date-picker'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { EVERY_WEEKS_OPTIONS, WEEKDAY_OPTIONS } from '../../../model/options'

const REG_R = rangesOf(regularIncomeInputSchema)

export interface RegularScheduleValue {
  period: RegularPeriod
  day: number | null
  weekday: number
  everyWeeks: number
  weekdaysOnly: boolean
  startedAt: number | null
}

/**
 * When a regular income comes, by its period: a day of month, a weekday (every 1–4 weeks), or every day (Mon–Fri only
 * if asked); and the day it is expected from. Every 2+ weeks are counted from that day.
 */
export function RegularScheduleFields({
  id,
  value: v,
  onChange,
  onDayValidity
}: {
  id: string
  value: RegularScheduleValue
  onChange: (patch: Partial<RegularScheduleValue>) => void
  onDayValidity: (valid: boolean) => void
}): ReactElement {
  const weekday = WEEKDAYS.find((w) => w.value === v.weekday)?.label.toLowerCase() ?? ''
  const start = (
    <Field
      label="Починаючи з"
      htmlFor={`${id}-start`}
      hint={
        v.period === 'week' && v.everyWeeks > 1
          ? `Від цієї дати рахуються тижні: перша виплата — найближчий ${weekday}.`
          : undefined
      }
    >
      <DatePicker
        id={`${id}-start`}
        value={v.startedAt}
        onChange={(startedAt) => onChange({ startedAt })}
        placeholder="Від початку"
      />
    </Field>
  )
  if (v.period === 'month')
    return (
      <div className="grid grid-cols-2 items-start gap-3">
        <NumberField
          id={`${id}-day`}
          label="День надходження"
          integer
          live
          {...REG_R.day}
          value={v.day}
          onCommit={(day) => onChange({ day })}
          onValidityChange={onDayValidity}
          error={v.day === null ? 'Вкажіть день місяця' : undefined}
        />
        {start}
      </div>
    )
  if (v.period === 'week')
    return (
      <>
        <div className="grid grid-cols-2 items-start gap-3">
          <Field label="День тижня" htmlFor={`${id}-weekday`}>
            <Choice
              id={`${id}-weekday`}
              value={String(v.weekday)}
              onChange={(w) => w !== null && onChange({ weekday: Number(w) })}
              options={WEEKDAY_OPTIONS}
            />
          </Field>
          <Field label="Як часто" htmlFor={`${id}-every`}>
            <Choice
              id={`${id}-every`}
              value={String(v.everyWeeks)}
              onChange={(n) => n !== null && onChange({ everyWeeks: Number(n) })}
              options={EVERY_WEEKS_OPTIONS}
            />
          </Field>
        </div>
        {start}
      </>
    )
  return (
    <>
      {start}
      <div className="flex items-center gap-3">
        <Switch
          id={`${id}-weekdays`}
          checked={v.weekdaysOnly}
          onCheckedChange={(weekdaysOnly) => onChange({ weekdaysOnly })}
        />
        <Label htmlFor={`${id}-weekdays`} className="text-body text-foreground">
          Лише будні (пн–пт)
        </Label>
      </div>
    </>
  )
}
