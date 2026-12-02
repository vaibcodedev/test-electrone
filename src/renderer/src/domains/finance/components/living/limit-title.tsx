import { type ReactElement } from 'react'
import { type LivingRow } from '@shared/domain/finance'
import { fmtMoney } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CATEGORY_LABEL } from '../../model/money'

/** The category name, and «понад ліміт» by how much — a badge next to it, so a narrow tile never cuts it. */
export function LimitTitle({
  row: r,
  className
}: {
  row: LivingRow
  className?: string
}): ReactElement {
  const label = CATEGORY_LABEL[r.category]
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
              +{fmtMoney(over, r.currency)}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Понад ліміт на {fmtMoney(over, r.currency)}</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
