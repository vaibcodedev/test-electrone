import { useId, type ReactElement } from 'react'
import { type PlanSettings } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { NumberField } from '@/components/common/form/number-field'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'
import { SETTINGS_R } from '../../../model/limits'

export function MarginEdit({
  f,
  settings
}: {
  f: PlanForecast
  settings: PlanSettings
}): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  return (
    <NumberField
      id={`${id}-margin`}
      label="Запас на місяць"
      hint="На дрібні непередбачені витрати: береться лише з грошей, що пішли б планам, тож нестачі не створює. У поточному місяці — частка за дні, що лишились"
      {...SETTINGS_R.margin}
      unit={CURRENCY_SIGN[f.base]}
      value={settings.margin}
      onCommit={(margin) => save.mutate({ margin: margin ?? 0 })}
    />
  )
}
