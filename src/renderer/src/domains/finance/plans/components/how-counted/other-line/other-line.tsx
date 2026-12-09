import type { ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import type { PlanSettings } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { money } from '../../../model/labels'
import { otherSuggestText, otherText, type HowCountedFacts } from '../../../model/how-counted-text'
import { Line } from '../line'
import { Suggest } from '../suggest'
import { Edit } from '../edit'
import { OtherEdit } from '../other-edit'

/** «Інші витрати»: what was said, the typical spending of the history with «Врахувати», and «Змінити». */
export function OtherLine({
  value,
  f,
  settings,
  suggestions,
  onCount
}: {
  value: number
  f: PlanForecast
  settings: PlanSettings
  suggestions: HowCountedFacts['otherSuggest']
  onCount: (currency: Currency, amount: number) => void
}): ReactElement {
  return (
    <Line
      sign="−"
      label="Інші витрати"
      value={value}
      base={f.base}
      detail={
        <>
          {otherText(f)}
          {suggestions.map((s) => (
            <Suggest
              key={s.currency}
              text={otherSuggestText(s)}
              action={`Врахувати ${money(s.suggested, s.currency)}`}
              onClick={() => onCount(s.currency, s.suggested)}
            />
          ))}
        </>
      }
      edit={
        <Edit label="Змінити інші витрати">
          <OtherEdit f={f} settings={settings} />
        </Edit>
      }
    />
  )
}
