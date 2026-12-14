import type { ReactElement } from 'react'
import { hasForeign, type BaseMoney } from '@shared/domain/finance'
import { COMPACT_FROM } from '@/lib/format/format'
import { breakdownLines, fmtBase, pendingLine } from '@/lib/format/base-money'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** As MoneyValue: never wider than its tile, the line breaks before the currency. */
const FIT = 'inline-block max-w-full overflow-x-clip text-ellipsis align-bottom tabular-nums'

/**
 * A sum of several currencies as one number in the base currency (convert.ts): the number big; the breakdown — what
 * each currency brought, what it is in the base and at what rate — in the tooltip (focusable, so the keyboard and a
 * screen reader get it too); amounts still without a rate under the number («+ 5 $ без курсу»), never added as 0.
 * A sum all in the base has no «≈» but the same notation (`fmtBase`: «2 600 ₴», never «2 600 грн» beside
 * «≈ 4 150 ₴» in one column); shortened from 100 000, the exact sum in its tooltip.
 */
export function BaseMoneyValue({
  money,
  sign = false,
  tone = 'surface',
  className
}: {
  money: BaseMoney
  sign?: boolean
  /** Background of the tile: on `ink` the line under the number is `text-ink-muted`. */
  tone?: 'surface' | 'ink'
  className?: string
}): ReactElement {
  const prefix = sign && money.total > 0 ? '+' : ''
  const pending = pendingLine(money)
  const muted = tone === 'ink' ? 'text-ink-muted' : 'text-muted-foreground'
  const foreign = hasForeign(money)
  const approx = foreign ? '≈ ' : ''
  const exact = `${approx}${prefix}${fmtBase(money.total, money.base, true)}`
  const short = `${prefix}${fmtBase(money.total, money.base)}`
  const lines = foreign ? breakdownLines(money) : []
  // A tooltip only when it says more than the number: the breakdown, or the exact sum of a shortened one.
  const tip = foreign || Math.abs(money.total) >= COMPACT_FROM
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              data-base-money=""
              aria-label={[exact, ...lines].join(' ')}
              className={cn(
                FIT,
                'cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
            >
              {foreign && <>≈&nbsp;</>}
              {short}
            </span>
          </TooltipTrigger>
          <TooltipContent className="flex max-w-80 flex-col gap-1">
            <span className="font-medium">{exact}</span>
            {lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </TooltipContent>
        </Tooltip>
      ) : (
        <span className={FIT} title={exact}>
          {short}
        </span>
      )}
      {pending && (
        <span className={cn('font-sans text-caption font-normal tracking-normal', muted)}>
          {pending}
        </span>
      )}
    </span>
  )
}
