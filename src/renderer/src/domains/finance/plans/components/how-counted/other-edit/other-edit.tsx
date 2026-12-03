import { useId, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import { type PlanSettings } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { NumberField } from '@/components/common/form/number-field'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'
import { SETTINGS_R } from '../../../model/limits'

export function OtherEdit({
  f,
  settings
}: {
  f: PlanForecast
  settings: PlanSettings
}): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const currencies = [
    ...new Set<Currency>([
      f.base,
      ...settings.otherSpending.map((o) => o.currency),
      ...f.other.suggestions.map((s) => s.currency)
    ])
  ]
  const set = (currency: Currency, amount: number | null): void =>
    save.mutate({
      otherSpending: [
        ...settings.otherSpending.filter((o) => o.currency !== currency),
        ...(amount ? [{ currency, amount }] : [])
      ]
    })
  return (
    <>
      <span className="text-body font-medium">Інші витрати на місяць</span>
      <p className="text-caption text-muted-foreground">
        Те, чого не покривають регулярні платежі, ліміти на життя й борги: конекти, техніка,
        подарунки.
      </p>
      {currencies.map((c) => (
        <NumberField
          key={c}
          id={`${id}-${c}`}
          label={c}
          {...SETTINGS_R.margin}
          unit={CURRENCY_SIGN[c]}
          value={settings.otherSpending.find((o) => o.currency === c)?.amount ?? null}
          onCommit={(n) => set(c, n)}
        />
      ))}
    </>
  )
}
