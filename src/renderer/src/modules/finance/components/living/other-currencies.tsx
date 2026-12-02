import { type ReactElement } from 'react'
import { type LivingRow } from '@shared/domain/finance'
import { fmtMoney } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'

/** Spending in a currency without its own limit: next to the row, never converted. */
export function OtherCurrencies({ row }: { row: LivingRow }): ReactElement | null {
  const entries = moneyEntries(row.otherCurrencies)
  if (!entries.length) return null
  return (
    <p className="text-caption text-muted-foreground">
      Ще {entries.map(([c, v]) => fmtMoney(v, c)).join(' · ')} — без ліміту в цій валюті
    </p>
  )
}
