import type { ReactElement } from 'react'
import type { PlanContext } from '@shared/domain/plans'
import { joinMoney } from '../../../model/how-counted'

/** What there is now, and that it is not added to plans by itself. */
export function BalancesNote({
  balances
}: {
  balances: PlanContext['balances']
}): ReactElement | null {
  if (!balances.length) return null
  return (
    <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
      Скільки є зараз:{' '}
      {joinMoney(balances.map((x) => ({ title: x.name, amount: x.amount, currency: x.currency })))}.
      Залишки до плану самі не додаються: скільки з них на цю ціль — вкажіть в «Уже відкладено», на
      решту цього місяця — у «Гроші на витрати до кінця місяця».
    </p>
  )
}
