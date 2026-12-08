import type { ReactElement } from 'react'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { plural } from '@/lib/format/format'
import { tileMoney } from '@/components/common/data/money-value'
import { StatTile } from '@/components/common/data/stat-tile'

/**
 * The low summary row over «Виплати з платформ» (StatTile compact, as «Клієнти й проєкти»): what reached the card
 * (ink, the row's accent and the point of a withdrawal), what left the platforms, what the fees took. Per currency,
 * never converted: the main currency big, the others in the hint line, exact sums on hover. Narrower than three
 * tiles, the fees take the second row whole.
 */
export function WithdrawalsSummary({
  count,
  amount,
  fee,
  received
}: {
  count: number
  amount: MoneyByCurrency
  fee: MoneyByCurrency
  received: MoneyByCurrency
}): ReactElement {
  const got = tileMoney(received)
  const out = tileMoney(amount)
  const fees = tileMoney(fee)
  return (
    <div className="@container">
      <div className="stagger grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3">
        <StatTile
          size="compact"
          tone={got.main ? 'ink' : 'surface'}
          label="Надійшло"
          value={got.main}
          hint={got.others || 'після комісії та обміну'}
          empty={got.main ? undefined : 'Ще нічого не надійшло'}
        />
        <StatTile
          size="compact"
          label="Виведено"
          value={out.main}
          hint={out.others || `${count} ${plural(count, ['виплата', 'виплати', 'виплат'])}`}
          empty={out.main ? undefined : 'Виплат немає'}
        />
        <StatTile
          size="compact"
          className="@sm:col-span-2 @2xl:col-span-1"
          label="Комісії за виплати"
          value={fees.main}
          hint={fees.others}
          empty={fees.main ? undefined : 'Без комісій'}
        />
      </div>
    </div>
  )
}
