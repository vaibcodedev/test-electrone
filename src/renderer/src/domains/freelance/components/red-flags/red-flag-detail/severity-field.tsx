import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { SEVERITY_DOT, SEVERITY_OPTIONS, SEVERITY_VARIANT } from '../severity-badge'

/** «Наскільки серйозно» as a chip under the flag's title: a menu of the three levels, each with its colour dot. */
export function SeverityField({
  severity,
  onChange
}: {
  severity: number
  onChange: (v: number) => void
}): ReactElement {
  return (
    <ChoiceChip
      label="Наскільки серйозно"
      value={String(severity)}
      onChange={(v) => onChange(Number(v))}
      options={SEVERITY_OPTIONS.map((o) => ({
        value: o.value,
        label: o.label,
        dot: (
          <span
            aria-hidden
            className={cn('size-1.5 rounded-full', SEVERITY_DOT[SEVERITY_VARIANT[Number(o.value)]])}
          />
        )
      }))}
    />
  )
}
