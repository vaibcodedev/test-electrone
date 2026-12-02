import { type ReactElement } from 'react'
import { type LivingRow } from '@shared/domain/finance'
import { fmtMoney } from '@/lib/format/format'
import { ProgressLine } from '@/components/common/data/progress-line'

/** «Витрачено X з Y»; over the limit the full bar turns warn (the caption already shows X > Y). */
export function LimitProgress({ row: r }: { row: LivingRow }): ReactElement {
  return (
    <ProgressLine
      continuous
      value={r.spent}
      total={r.limit}
      tone={r.spent > r.limit ? 'warn' : 'lime'}
      label={`Витрачено ${fmtMoney(r.spent, r.currency)} з ${fmtMoney(r.limit, r.currency)}`}
      wrapLabel
    />
  )
}
