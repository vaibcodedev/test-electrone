import type { ReactElement } from 'react'
import { addMonths } from '@shared/domain/plans'
import { Choice } from '@/components/common/choice'
import { MONTH_NAMES } from '../month'

/**
 * A month (yyyy-mm) as two selects — the month and the year — not a day picker: a plan counts whole months. Months
 * before `min` can't be picked; years run from `min` to 20 years ahead (the forecast's horizon).
 */
export function MonthField({
  id,
  value,
  onChange,
  min,
  label
}: {
  id?: string
  value: string
  onChange: (month: string) => void
  min: string
  /** Names both selects for a screen reader («Термін»). */
  label: string
}): ReactElement {
  const [y, m] = value.split('-').map(Number)
  const minYear = Number(min.slice(0, 4))
  const years = Array.from({ length: 21 }, (_, i) => String(minYear + i))
  // A stored month older than `min` stays visible as it is.
  if (!years.includes(String(y))) years.unshift(String(y))
  const set = (year: number, month: number): void => {
    const next = `${year}-${String(month).padStart(2, '0')}`
    onChange(next < min ? min : next)
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
      <Choice
        id={id}
        aria-label={`${label}: місяць`}
        value={String(m)}
        onChange={(v) => v && set(y, Number(v))}
        options={MONTH_NAMES.map((name, i) => {
          const month = `${y}-${String(i + 1).padStart(2, '0')}`
          return { value: String(i + 1), label: name, disabled: month < min && month !== value }
        })}
      />
      <Choice
        aria-label={`${label}: рік`}
        value={String(y)}
        onChange={(v) => v && set(Number(v), m)}
        options={years.map((year) => ({ value: year, label: year }))}
      />
    </div>
  )
}

/** The default deadline of a new plan: a year from its start. */
export const defaultDeadline = (start: string): string => addMonths(start, 11)
