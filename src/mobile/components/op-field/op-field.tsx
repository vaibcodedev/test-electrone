import type { ReactElement } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldDescription } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { WEEKDAY_FULL, WEEKDAY_SHORT } from '@/domains/boards/model/repeat'
import { WEEKDAYS } from '@shared/domain/boards'
import { Combobox } from '@/components/common/form/combobox'
import { DatePicker } from '@/components/common/form/date-picker'
import { DayOfMonthField } from '@/components/common/form/day-of-month-field'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { Segmented } from '@/components/common/form/segmented'
import {
  hintOf,
  optionList,
  type Draft,
  type DraftValue,
  type FieldSpec,
  type FormContext
} from '../../model/forms'
import type { FormRules } from '../../model/forms'
import { MonthInput } from '../month-input'

/** Lists this long get a search field (the keyboard comes up over a shorter list for nothing). */
const SEARCH_FROM = 9

/** The phone's keyboard for a text field: the right layout, no capitals or autocorrect in addresses and code. */
const KEYBOARD: Record<
  'email' | 'tel' | 'url',
  { inputMode: 'email' | 'tel' | 'url'; autoComplete: string }
> = {
  email: { inputMode: 'email', autoComplete: 'email' },
  tel: { inputMode: 'tel', autoComplete: 'tel' },
  url: { inputMode: 'url', autoComplete: 'url' }
}

/**
 * One field of a phone form, drawn with the desktop's own controls (Field, NumberField, DatePicker, Combobox,
 * Segmented): the limits, ranges and the required mark come from the operation's schema. 16px text — iOS doesn't
 * zoom in.
 */
export function OpField({
  field: f,
  id,
  draft,
  ctx,
  rules,
  error,
  onChange
}: {
  field: FieldSpec
  id: string
  draft: Draft
  ctx: FormContext
  rules: FormRules
  error?: string
  onChange: (name: string, value: DraftValue) => void
}): ReactElement {
  const value = draft[f.name] ?? null
  const set = (v: DraftValue): void => onChange(f.name, v)
  const required = !!rules.required[f.name] || !!f.required?.(draft)
  const hint = hintOf(f, draft)
  switch (f.kind) {
    case 'number': {
      const range = rules.ranges[f.name] ?? {}
      return (
        <NumberField
          id={id}
          label={f.label}
          hint={hint}
          value={typeof value === 'number' ? value : null}
          onCommit={set}
          {...range}
          integer={f.integer ?? range.integer}
          unit={f.unit?.(draft) || undefined}
          required={required}
          error={error}
          live
          // 44px like the form's other fields (the desktop's input group is 36px).
          className="[&_[data-slot=input-group]]:h-11"
        />
      )
    }
    case 'switch':
      return (
        <div className="flex flex-col gap-1">
          <div className="flex min-h-11 items-center justify-between gap-4">
            <Label htmlFor={id} className="text-body font-normal">
              {f.label}
            </Label>
            <Switch
              id={id}
              checked={value === true}
              onCheckedChange={(v) => set(v)}
              aria-describedby={hint ? `${id}-hint` : undefined}
            />
          </div>
          {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
        </div>
      )
    default:
      return (
        <Field label={f.label} htmlFor={id} required={required} error={error} hint={hint}>
          {control(f, id, value, set, draft, ctx, rules)}
        </Field>
      )
  }
}

function control(
  f: FieldSpec,
  id: string,
  value: DraftValue,
  set: (v: DraftValue) => void,
  draft: Draft,
  ctx: FormContext,
  rules: FormRules
): ReactElement | null {
  const max = rules.limits[f.name] ?? (f.kind === 'text' ? f.max : undefined)
  switch (f.kind) {
    case 'text': {
      const kb = f.type && f.type !== 'text' ? KEYBOARD[f.type] : undefined
      // Addresses, commands and English words: no capital letter and no autocorrect.
      const plain = f.capitalize === 'none' || !!f.lang || !!kb
      return (
        <Input
          id={id}
          type={f.type ?? 'text'}
          inputMode={kb?.inputMode}
          autoComplete={f.autoComplete ?? kb?.autoComplete ?? 'off'}
          autoCapitalize={plain ? 'none' : 'sentences'}
          autoCorrect={plain ? 'off' : 'on'}
          spellCheck={!plain}
          lang={f.lang}
          enterKeyHint="next"
          placeholder={f.placeholder}
          maxLength={max}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => set(e.target.value)}
          className="h-11"
        />
      )
    }
    case 'area':
      return (
        <Textarea
          id={id}
          lang={f.lang}
          placeholder={f.placeholder}
          maxLength={max}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => set(e.target.value)}
        />
      )
    case 'date':
      return (
        <DatePicker
          id={id}
          value={typeof value === 'number' ? value : null}
          onChange={set}
          withTime={f.withTime?.(draft) ?? false}
          clearable={!!f.nullable}
          className="[&_button]:h-11"
        />
      )
    case 'day':
      return (
        <DayOfMonthField
          id={id}
          size="touch"
          value={typeof value === 'number' ? value : null}
          onChange={set}
        />
      )
    case 'weekdays': {
      const days = typeof value === 'string' && value ? value.split(',') : []
      return (
        <ToggleGroup
          type="multiple"
          variant="segment"
          size="touch"
          aria-label={f.label}
          value={days}
          // At least one day: the last one can't be switched off (as on the computer).
          onValueChange={(next) =>
            next.length &&
            set(
              next
                .map(Number)
                .sort((a, b) => a - b)
                .join(',')
            )
          }
          // Seven 44px days don't fit one row of a phone: two even rows (4 + 3), not a lone «Нд».
          className="grid grid-cols-4"
        >
          {WEEKDAYS.map((d) => (
            <ToggleGroupItem key={d} value={String(d)} aria-label={WEEKDAY_FULL[d - 1]}>
              {WEEKDAY_SHORT[d - 1]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )
    }
    case 'month':
      return (
        <MonthInput
          id={id}
          value={typeof value === 'string' ? value : f.min(ctx)}
          min={f.min(ctx)}
          max={f.max(ctx)}
          onChange={set}
        />
      )
    case 'choice': {
      const options = optionList(f, ctx, draft)
      if (f.segment)
        return (
          <Segmented
            label={f.label}
            size="touch"
            wrap
            value={value === null ? '' : String(value)}
            onChange={(v) => set(v === '' ? null : v)}
            options={[...(f.none ? [{ value: '', label: f.none }] : []), ...options]}
          />
        )
      return (
        <Combobox
          id={id}
          value={value === null ? null : String(value)}
          options={options}
          onChange={set}
          placeholder={f.none ?? 'Вибрати…'}
          clearable={!!f.none}
          clearLabel={f.none}
          searchable={options.length >= SEARCH_FROM}
          className="h-11"
        />
      )
    }
    default:
      return null
  }
}
