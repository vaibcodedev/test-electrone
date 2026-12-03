import { useId, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import { type PlanSettings } from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { fmtDay } from '@/lib/format/format'
import { NumberField } from '@/components/common/form/number-field'
import { EditableScope } from '@/components/common/record/editable-scope'
import { Button } from '@/components/ui/button'
import { fmtRate, CURRENCY_SIGN } from '@/lib/format/money'
import { approx, money } from '../../../model/labels'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'

/** The rates of foreign currencies in use: where each comes from, editable; the risk of a rate 2 units higher. */
export function Rates({
  f,
  settings,
  r
}: {
  f: PlanForecast
  settings: PlanSettings
  r?: PlanResult
}): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const sign = CURRENCY_SIGN[f.base]
  const set = (currency: Currency, patch: { sell?: number | null; buy?: number | null }): void => {
    const cur = settings.rates.find((x) => x.currency === currency) ?? {
      currency,
      sell: null,
      buy: null
    }
    save.mutate({
      rates: [...settings.rates.filter((x) => x.currency !== currency), { ...cur, ...patch }]
    })
  }
  return (
    // Editable in the record's view mode too: rates are assumptions of every plan, not fields of this one.
    <EditableScope>
      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
        <span className="text-body font-medium">Курси валют</span>
        <ul className="flex flex-col gap-3">
          {f.rates.map((x) => {
            const risk = r?.fx.find((v) => v.currency === x.currency)
            return (
              <li key={x.currency} className="flex flex-col gap-2">
                <div className="grid grid-cols-2 items-start gap-3">
                  <NumberField
                    id={`${id}-${x.currency}-sell`}
                    label={`Продаж ${x.currency}`}
                    step={0.0001}
                    precision={4}
                    min={0.0001}
                    max={1000}
                    unit={sign}
                    value={x.sell}
                    placeholder="Вкажіть курс"
                    hint={
                      x.sellFrom === 'withdrawal' && x.withdrawalAt
                        ? `З виплати ${fmtDay(x.withdrawalAt)}`
                        : x.sellFrom === 'set'
                          ? 'Ваш курс'
                          : 'Дохід у валюті → гривні'
                    }
                    onCommit={(sell) => set(x.currency, { sell })}
                  />
                  <NumberField
                    id={`${id}-${x.currency}-buy`}
                    label={`Купівля ${x.currency}`}
                    step={0.0001}
                    precision={4}
                    min={0.0001}
                    max={1000}
                    unit={sign}
                    value={x.buy}
                    placeholder="Вкажіть курс"
                    hint={
                      x.buy !== null
                        ? 'Ваш курс'
                        : x.needsBuy
                          ? 'Потрібен: є борг, платіж чи ціль у цій валюті'
                          : 'Знадобиться, якщо купуватимете валюту'
                    }
                    onCommit={(buy) => set(x.currency, { buy })}
                  />
                </div>
                {x.needsBuy && x.buy === null && x.sell !== null && (
                  // One click instead of typing — but said: the buying rate is usually higher.
                  <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => set(x.currency, { buy: x.sell })}
                    >
                      Як курс продажу ({fmtRate(x.sell)})
                    </Button>
                    Курс купівлі зазвичай вищий — тоді борги й платежі у валюті обійдуться дорожче.
                  </div>
                )}
                {risk && (
                  <p className="text-caption text-muted-foreground">
                    {risk.net > 0
                      ? `До терміну плану купуєте ≈ ${money(risk.net, x.currency)}: якщо курс зросте на 2 ${sign}, знадобиться ще ${approx(risk.net * 2, f.base)}.`
                      : `До терміну плану продаєте ≈ ${money(-risk.net, x.currency)}: якщо курс зросте на 2 ${sign}, отримаєте на ${approx(-risk.net * 2, f.base)} більше.`}
                  </p>
                )}
                {x.sell !== null && x.buy !== null && x.buy < x.sell && (
                  <p className="text-caption text-warn">
                    Курс купівлі нижчий за курс продажу ({fmtRate(x.buy)} &lt; {fmtRate(x.sell)}) —
                    перевірте.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        <p className="text-caption text-muted-foreground">
          Курси задаєте ви, з інтернету вони не беруться. Усі перерахунки — приблизні (≈). Діють для
          всіх планів.
        </p>
      </div>
    </EditableScope>
  )
}
