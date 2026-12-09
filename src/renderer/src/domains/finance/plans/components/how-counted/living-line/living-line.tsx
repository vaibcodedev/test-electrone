import type { ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { money } from '../../../model/labels'
import {
  livingSuggestText,
  livingText,
  type HowCountedFacts
} from '../../../model/how-counted-text'
import { Line } from '../line'
import { Suggest } from '../suggest'

/** «На життя»: the living limits, and a limit the last months outgrew with «Оновити ліміт». */
export function LivingLine({
  value,
  base,
  living,
  suggestions,
  onUpdateLimit
}: {
  value: number
  base: Currency
  living: HowCountedFacts['living']
  suggestions: PlanForecast['living']['suggestions']
  onUpdateLimit: (limitId: string, amount: number) => void
}): ReactElement {
  return (
    <Line
      sign="−"
      label="На життя"
      value={value}
      base={base}
      detail={
        <>
          {livingText(living)}
          {suggestions.map((s) => (
            <Suggest
              key={s.limitId}
              text={livingSuggestText(s)}
              action={`Оновити ліміт до ${money(s.suggested, s.currency)}`}
              onClick={() => onUpdateLimit(s.limitId, s.suggested)}
            />
          ))}
        </>
      }
    />
  )
}
