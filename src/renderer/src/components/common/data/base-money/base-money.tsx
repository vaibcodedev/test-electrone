import type { ReactElement } from 'react'
import { hasForeign, type BaseMoney } from '@shared/domain/finance'
import { fmtMoney, fmtMoneyShort } from '@/lib/format/format'
import { breakdownLines, pendingLine } from '@/lib/format/base-money'
import { cn } from '@/lib/utils'
import { MoneyValue } from '@/components/common/data/money-value'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * The approximate sum on a tile: the currency sign instead of its name, kopecks kept under 100 000, thousands from
 * 100 000 («≈ 114,5 тис. ₴», not a «≈ 114,5 тис. г…» cut at the tile's edge).
 */
function fmtApprox(amount: number, currency: string): string {
  const abs = Math.abs(amount)
  const whole = abs >= 100_000 || Number.isInteger(amount)
  try {
    return new Intl.NumberFormat('uk-UA', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      notation: abs >= 100_000 ? 'compact' : 'standard',
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: abs >= 100_000 ? 1 : whole ? 0 : 2
    }).format(amount)
  } catch {
    return fmtMoneyShort(amount, currency)
  }
}

/** As MoneyValue: never wider than its tile, the line breaks before the currency. */
const FIT = 'inline-block max-w-full overflow-x-clip text-ellipsis align-bottom tabular-nums'

/**
 * A sum of several currencies as one number in the base currency (convert.ts): the number big; the breakdown — what
 * each currency brought, what it is in the base and at what rate — in the tooltip (focusable, so the keyboard and a
 * screen reader get it too); amounts still without a rate under the number («+ 5 $ без курсу»), never added as 0.
 * A sum all in the base is a plain MoneyValue.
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
  const exact = `${prefix}${fmtMoney(money.total, money.base)}`
  const short = `${prefix}${fmtApprox(money.total, money.base)}`
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      {hasForeign(money) ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              data-base-money=""
              aria-label={`${exact}. ${breakdownLines(money).join(' ')}`}
              className={cn(
                FIT,
                'cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
            >
              ≈&nbsp;{short}
            </span>
          </TooltipTrigger>
          <TooltipContent className="flex max-w-80 flex-col gap-1">
            <span className="font-medium">{`≈ ${exact}`}</span>
            {breakdownLines(money).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </TooltipContent>
        </Tooltip>
      ) : (
        <MoneyValue amount={money.total} currency={money.base} sign={sign} />
      )}
      {pending && (
        <span className={cn('font-sans text-caption font-normal tracking-normal', muted)}>
          {pending}
        </span>
      )}
    </span>
  )
}
