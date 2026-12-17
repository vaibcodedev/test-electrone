import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { cn } from '@/lib/utils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SEVERITY_DOT, SEVERITY_OPTIONS, SEVERITY_VARIANT, SeverityBadge } from '../severity-badge'

/**
 * Coloured badge while reading (the record's main signal). While editing — a Select: three segments
 * don't fit the narrow aside column (docs/design-system.md → Переключатели).
 */
export function SeverityField({
  id,
  severity,
  onChange
}: {
  id: string
  severity: number
  onChange: (v: number) => void
}): ReactElement {
  const readOnly = useReadOnly()
  return (
    <Field label="Наскільки серйозно" htmlFor={id}>
      {readOnly ? (
        <div data-view>
          <SeverityBadge severity={severity} />
        </div>
      ) : (
        <Select value={String(severity)} onValueChange={(v) => onChange(Number(v))}>
          <SelectTrigger id={id} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SEVERITY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                <span
                  aria-hidden
                  className={cn(
                    'size-1.5 rounded-full',
                    SEVERITY_DOT[SEVERITY_VARIANT[Number(o.value)]]
                  )}
                />
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  )
}
