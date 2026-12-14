import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { StatTile } from '@/components/common/data/stat-tile'
import { MoneyLines } from '@/components/common/data/money-value'
import { isEmptyBase, type BaseMoney, type MoneyByCurrency } from '@shared/domain/finance'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { moneyEntries } from '@/lib/format/money'
import { cn } from '@/lib/utils'

/**
 * Month-summary tile: one number in the base currency (`base`, each amount at the rate of its day; the breakdown by
 * currency in its tooltip), or one line per currency (`value`), big sums shortened («250 тис. USD»). Without money it
 * says `empty` in words («ще немає оплат»), never a lone «—» (docs/design-system.md →
 * Паттерны форм). `hint` explains a number, so it is dropped with the number; `warning` always shows,
 * under the hint, not instead of it.
 */
export function MoneyStatTile({
  value,
  base,
  empty,
  hint,
  warning,
  ...props
}: Omit<ComponentProps<typeof StatTile>, 'value'> & {
  value?: MoneyByCurrency
  /** The sum in the base currency: wins over `value`. */
  base?: BaseMoney
  empty: string
  warning?: ReactNode
}): ReactElement {
  const hasMoney = base ? !isEmptyBase(base) : moneyEntries(value).length > 0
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
        hasMoney && base ? (
          <BaseMoneyValue
            money={base}
            tone={props.tone === 'ink' ? 'ink' : 'surface'}
            className="text-stat-sm leading-tight tracking-normal"
          />
        ) : hasMoney ? (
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
