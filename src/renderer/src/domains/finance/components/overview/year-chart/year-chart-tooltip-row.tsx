import type { ReactElement } from 'react'
import type { BaseMoney } from '@shared/domain/finance'
import { pendingLine } from '@/lib/format/base-money'
import { baseText, partsText } from './year-chart-model'

/**
 * One series in the month's tooltip: a line key of its colour, the name, the sum in the base currency («≈» when
 * converted), then what it is made of by currency and what still waits for its rate.
 */
export function YearChartTooltipRow({
  label,
  color,
  money
}: {
  label: string
  color: string
  money: BaseMoney
}): ReactElement {
  const parts = partsText(money)
  const waits = pendingLine(money)
  return (
    <div className="flex w-full items-stretch gap-2">
      <span aria-hidden className="w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium text-foreground tabular-nums">{baseText(money)}</span>
        </div>
        {parts && <span className="text-muted-foreground tabular-nums">{parts}</span>}
        {waits && <span className="text-muted-foreground">{waits}</span>}
      </div>
    </div>
  )
}
