import { type ReactElement } from 'react'
import { type LivingRow } from '@shared/domain/finance'
import { fmtMoney } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'

/**
 * Spending in a currency without its own limit, next to the row: already in the limit in the base currency (at the
 * rate of each expense's day), or apart — a limit in another currency, or the rate not known yet.
 */
export function OtherCurrencies({ row }: { row: LivingRow }): ReactElement | null {
  const apart = moneyEntries(row.otherCurrencies)
  const counted = moneyEntries(row.converted)
  if (!apart.length && !counted.length) return null
  const list = (e: typeof apart): string => e.map(([c, v]) => fmtMoney(v, c)).join(' · ')
  return (
    <p className="text-caption text-muted-foreground">
      {counted.length > 0 && `Включно з ${list(counted)} за курсом дня кожної витрати`}
      {counted.length > 0 && apart.length > 0 && '. '}
      {apart.length > 0 && `Ще ${list(apart)} — без ліміту в цій валюті`}
    </p>
  )
}
