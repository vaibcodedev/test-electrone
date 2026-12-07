import { type ReactElement } from 'react'
import { type ProjectSummary } from '@shared/domain/crm'
import { fmtMoney, fmtPercent } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'

/** "на руки 540 $ (−10%)" — paid payments after the platform fee, per currency (never converted). */
export function NetPaid({ project: p }: { project: ProjectSummary }): ReactElement | null {
  const net = moneyEntries(p.netPaid)
  // Nothing paid yet: «на руки 0,00 USD» would pass a zero off as data; the fee is in «Умови».
  if (!p.platformId || p.billing === 'none' || !net.length) return null
  return (
    <span className="text-caption text-muted-foreground">
      на руки{' '}
      <span className="text-foreground">{net.map(([c, v]) => fmtMoney(v, c)).join(' + ')}</span>
      {p.effectiveFeePercent > 0 && ` (−${fmtPercent(p.effectiveFeePercent)})`}
    </span>
  )
}
