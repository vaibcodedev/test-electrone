import type { ReactElement } from 'react'
import { Combobox } from '@/components/common/form/combobox'
import { monthName } from '../../model/helpers'

/** Every month from `min` to `max` (yyyy-mm). */
function months(min: string, max: string): string[] {
  const out: string[] = []
  let [y, m] = min.split('-').map(Number)
  for (let key = min; key <= max;) {
    out.push(key)
    m++
    if (m > 12) {
      m = 1
      y++
    }
    key = `${y}-${String(m).padStart(2, '0')}`
  }
  return out
}

/**
 * A month (yyyy-mm) for a finance plan: one list «Грудень 2026», «Січень 2027»… with a search (type «2028»). A plan
 * counts whole months, so there is no day to pick; the Radix Select of the desktop's MonthField injects a style the
 * phone's CSP refuses.
 */
export function MonthInput({
  id,
  value,
  min,
  max,
  onChange
}: {
  id?: string
  value: string
  min: string
  max: string
  onChange: (month: string) => void
}): ReactElement {
  const options = months(min, max).map((m) => ({ value: m, label: monthName(m) }))
  return (
    <Combobox
      id={id}
      value={value}
      options={options}
      onChange={(m) => m && onChange(m)}
      searchPlaceholder="Місяць або рік"
      className="h-11"
    />
  )
}
