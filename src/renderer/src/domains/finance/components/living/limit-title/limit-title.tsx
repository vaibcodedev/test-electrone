import { type ReactElement } from 'react'
import { type LivingRow, EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { fmtMoney, fmtMoneyCompact } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * The category name, and «понад ліміт» by how much — a badge next to it, so a narrow tile never cuts it. A big sum
 * is shortened in the badge; the exact one is in its tooltip.
 */
export function LimitTitle({
  row: r,
  className
}: {
  row: LivingRow
  className?: string
}): ReactElement {
  const label = EXPENSE_CATEGORY_LABEL[r.category]
  const over = r.spent - r.limit
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <span className="truncate text-body font-medium" title={label}>
        {label}
      </span>
      {over > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="warn"
              tabIndex={0}
              aria-label={`Понад ліміт на ${fmtMoney(over, r.currency)}`}
            >
              +{fmtMoneyCompact(over, r.currency)}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Понад ліміт на {fmtMoney(over, r.currency)}</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
