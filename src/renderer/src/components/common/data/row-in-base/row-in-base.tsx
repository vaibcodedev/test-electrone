import type { ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import type { RowInBase as Row } from '@shared/domain/finance'
import { fmtMoneyShort } from '@/lib/format/format'
import { rowBaseText } from '@/lib/format/base-money'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Under a foreign record's amount: what it is in the base currency («≈ 207,50 ₴»), the rate and its day in the tooltip
 * («за курсом на 12 грудня: 41,5 ₴/$»); a rate still coming says so («курс уточнюється»). Nothing for a record in the
 * base itself.
 */
export function RowInBase({
  row,
  currency,
  className
}: {
  row: Row | undefined
  currency: Currency
  className?: string
}): ReactElement | null {
  const text = rowBaseText(row, currency)
  if (!row || !text) return null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={text}
          className={cn(
            'block cursor-help rounded-sm text-caption font-normal text-muted-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className
          )}
        >
          {row.amount === null ? 'курс уточнюється' : `≈ ${fmtMoneyShort(row.amount, row.base)}`}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{text}</TooltipContent>
    </Tooltip>
  )
}
