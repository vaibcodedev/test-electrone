import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { StatTile } from '@/components/common/data/stat-tile'
import { MoneyLines } from '@/components/common/data/money-value'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { moneyEntries } from '@/lib/format/money'
import { cn } from '@/lib/utils'

/**
 * Month-summary tile: one line per currency, big sums shortened («250 тис. USD»). Without money it
 * says `empty` in words («ще немає оплат»), never a lone «—» (docs/design-system.md →
 * Паттерны форм). `hint` explains a number, so it is dropped with the number; `warning` always shows,
 * under the hint, not instead of it.
 */
export function MoneyStatTile({
  value,
  empty,
  hint,
  warning,
  ...props
}: Omit<ComponentProps<typeof StatTile>, 'value'> & {
  value: MoneyByCurrency | undefined
  empty: string
  warning?: ReactNode
}): ReactElement {
  const hasMoney = moneyEntries(value).length > 0
  const shownHint = hasMoney ? hint : undefined
  return (
    <StatTile
      {...props}
      hint={
        shownHint && warning ? (
          <>
            <span className="block">{shownHint}</span>
            <span className="mt-1 block">{warning}</span>
          </>
        ) : (
          (warning ?? shownHint)
        )
      }
      value={
        hasMoney ? (
          <MoneyLines
            value={value}
            compact
            emptyLabel={empty}
            className="text-stat-sm leading-tight tracking-normal"
          />
        ) : (
          // A block of its own: inline, the phrase would sit on the tile's 28px headline line box.
          <span
            className={cn(
              'block font-sans text-body leading-snug font-normal tracking-normal',
              props.tone === 'ink' ? 'text-ink-muted' : 'text-muted-foreground'
            )}
          >
            {empty}
          </span>
        )
      }
    />
  )
}
