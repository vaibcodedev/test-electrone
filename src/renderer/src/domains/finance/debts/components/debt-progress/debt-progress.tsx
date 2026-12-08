import type { ReactElement } from 'react'
import type { Debt } from '@shared/domain/debts'
import { cn } from '@/lib/utils'
import { Meter } from '@/components/common/data/meter'
import { debtProgress } from '../../model/debt-row'

/**
 * The middle of a debt row, as the project row's: a thin bar across the whole column (this month's payment: paid of
 * the required one) and one caption line under it — «36% · до 25 грудня». Every row has both, so the column reads as
 * one: without a monthly payment the track is empty and the caption says the term («повернути до 1 січня»). A missed
 * term is said in warn («платіж 2 грудня не внесено»).
 */
export function DebtProgress({
  debt,
  onInk = false
}: {
  debt: Debt
  /** The row is open beside the list (ink): the warn colour fails contrast there, the words say it. */
  onInk?: boolean
}): ReactElement {
  const { bar, amount, term, full } = debtProgress(debt)
  return (
    <div className="min-w-0">
      {bar ? (
        <Meter value={bar.value} max={bar.max} label={bar.label} className="mb-2" />
      ) : (
        <div aria-hidden className="mb-2 h-1.5 rounded-full bg-foreground/10" />
      )}
      <div className="truncate text-caption text-muted-foreground tabular-nums" title={full}>
        {amount && `${amount} · `}
        <span className={cn(term.warn && !onInk && 'text-warn')}>{term.text}</span>
      </div>
    </div>
  )
}
