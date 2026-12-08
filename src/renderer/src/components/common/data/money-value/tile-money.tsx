import type { ReactNode } from 'react'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { fmtMoney, fmtMoneyShort } from '@/lib/format/format'
import { splitMoney } from '@/lib/format/money'
import { MoneyValue } from './money-value'

/** Other currencies named in the hint line; past that «і ще N» — whole sums, never one cut in the middle. */
const OTHERS_SHOWN = 2

/**
 * A per-currency amount for a low stat tile (StatTile `size="compact"`): the main currency big (`main`, MoneyValue —
 * a long sum is shortened, the exact one in its tooltip), the others for the hint line, short («+ 150 EUR · 900
 * GBP», «+ 8 400 EUR і ще 3»); their exact sums in `title` on hover and in the words a screen reader hears. No money —
 * `main` is undefined (the tile says `empty` in words).
 */
export function tileMoney(value: MoneyByCurrency | undefined): {
  main: ReactNode
  others: ReactNode
} {
  const { main, rest } = splitMoney(value)
  const shown = rest.length > OTHERS_SHOWN ? rest.slice(0, 1) : rest
  const more = rest.length - shown.length
  const exact = rest.map(([c, v]) => fmtMoney(v, c)).join(', ')
  return {
    main: main && <MoneyValue amount={main[1]} currency={main[0]} />,
    others: rest.length > 0 && (
      <span title={exact}>
        <span aria-hidden>
          + {shown.map(([c, v]) => fmtMoneyShort(v, c)).join(' · ')}
          {more > 0 && ` і ще ${more}`}
        </span>
        <span className="sr-only">{`і ще ${exact}`}</span>
      </span>
    )
  }
}
