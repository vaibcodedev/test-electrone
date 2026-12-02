import { type ReactElement } from 'react'
import { type ProjectSummary } from '@shared/domain/crm'
import { fmtMoney, fmtPercent } from '@/lib/format/format'

/** "на руки 540 $ (−10%)" — paid amount after the platform fee. */
export function NetPaid({ project: p }: { project: ProjectSummary }): ReactElement | null {
  // Nothing paid yet: «на руки 0,00 USD» would pass a zero off as data; the fee is in «Умови».
  if (!p.platformId || p.billing === 'none' || p.netPaidAmount === 0) return null
  return (
    <span className="text-caption text-muted-foreground">
      на руки <span className="text-foreground">{fmtMoney(p.netPaidAmount, p.currency)}</span>
      {p.effectiveFeePercent > 0 && ` (−${fmtPercent(p.effectiveFeePercent)})`}
    </span>
  )
}
