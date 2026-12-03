import { useId, type ReactElement } from 'react'
import { INCOME_MODES, type IncomeMode, type PlanSettings } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { Segmented } from '@/components/common/form/segmented'
import { NumberField } from '@/components/common/form/number-field'
import { INCOME_MODE_LABEL } from '../../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'
import { SETTINGS_R } from '../../../model/limits'

export function IncomeEdit({
  f,
  settings
}: {
  f: PlanForecast
  settings: PlanSettings
}): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const short = f.income.historyMonths < 3
  return (
    <>
      <span className="text-body font-medium">Прогноз доходу</span>
      <Segmented
        className="w-fit data-[variant=segment]:flex-wrap"
        size="xs"
        label="Як рахувати дохід"
        value={settings.incomeMode}
        onChange={(incomeMode: IncomeMode) => save.mutate({ incomeMode })}
        options={INCOME_MODES.map((m) => ({ value: m, label: INCOME_MODE_LABEL[m] }))}
      />
      {short && settings.incomeMode !== 'own' && (
        <p className="text-caption text-muted-foreground">
          Повних місяців історії менше трьох — поки рахується своя сума.
        </p>
      )}
      <NumberField
        id={`${id}-own`}
        label="Своя сума на місяць, крім регулярного доходу"
        {...SETTINGS_R.incomeOwn}
        unit={CURRENCY_SIGN[f.base]}
        value={settings.incomeOwn}
        onCommit={(incomeOwn) => save.mutate({ incomeOwn })}
      />
    </>
  )
}
