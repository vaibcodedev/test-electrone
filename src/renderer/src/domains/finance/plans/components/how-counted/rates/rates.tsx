import { useId, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { Currency } from '@shared/domain/crm'
import { type PlanSettings } from '@shared/domain/plans'
import type { PlanForecast, PlanResult, ResolvedRate } from '@shared/domain/plan-engine'
import { fmtDay } from '@/lib/format/format'
import { NumberField } from '@/components/common/form/number-field'
import { EditableScope } from '@/components/common/record/editable-scope'
import { Button } from '@/components/ui/button'
import { fmtRate, CURRENCY_SIGN } from '@/lib/format/money'
import { approx, money } from '../../../model/labels'
import { rateSourceLine, RATES_SETTINGS_ROUTE } from '../../../model/bank-rates'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'

/** Where the selling rate comes from, under its field. */
function sellHint(x: ResolvedRate): string {
  if (x.sellFrom === 'set') return 'Ваш курс'
  if (x.sellFrom === 'auto' && x.auto) return rateSourceLine(x.auto.source, x.auto.at)
  if (x.sellFrom === 'withdrawal' && x.withdrawalAt) return `З виплати ${fmtDay(x.withdrawalAt)}`
  return 'Дохід у валюті → гривні'
}

function buyHint(x: ResolvedRate): string {
  if (x.buyFrom === 'set') return 'Ваш курс'
  if (x.buyFrom === 'auto' && x.auto) return rateSourceLine(x.auto.source, x.auto.at)
  return x.needsBuy
    ? 'Потрібен: є борг, платіж чи ціль у цій валюті'
    : 'Знадобиться, якщо купуватимете валюту'
}

/**
 * The rates of foreign currencies in use: where each comes from (the person's own, the bank's latest, the latest
 * withdrawal), editable — a typed rate overrides the bank's until «Скинути до автоматичного»; the risk of a rate 2 units
 * higher.
 */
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
  const navigate = useNavigate()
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
  const anyAuto = f.rates.some((x) => x.auto)
  return (
    // Editable in the record's view mode too: rates are assumptions of every plan, not fields of this one.
    <EditableScope>
      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
        <span className="text-body font-medium">Курси валют</span>
        <ul className="flex flex-col gap-3">
          {f.rates.map((x) => {
            const risk = r?.fx.find((v) => v.currency === x.currency)
            const own = x.sellFrom === 'set' || x.buyFrom === 'set'
            return (
              <li key={x.currency} className="flex flex-col gap-2" data-rate={x.currency}>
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
                    hint={sellHint(x)}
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
                    hint={buyHint(x)}
                    onCommit={(buy) => set(x.currency, { buy })}
                  />
                </div>
                {own && x.auto && (
                  // The person's rate wins over the bank's; one click gives the bank's back.
                  <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                    <Button
                      variant="outline"
                      size="xs"
                      data-rate-reset
                      onClick={() => set(x.currency, { sell: null, buy: null })}
                    >
                      Скинути до автоматичного
                    </Button>
                    Банк: продаж {fmtRate(x.auto.sell)}, купівля {fmtRate(x.auto.buy)}
                  </div>
                )}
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
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 flex-1 text-caption text-muted-foreground">
            {anyAuto
              ? 'Курси Vault бере з банку сам, ваш курс завжди головніший.'
              : 'Курси вказуєте ви, або Vault бере їх з банку сам.'}{' '}
            Усі перерахунки — приблизні (≈). Діють для всіх планів.
          </p>
          <Button variant="subtle" size="xs" onClick={() => navigate(RATES_SETTINGS_ROUTE)}>
            Налаштування курсів
          </Button>
        </div>
      </div>
    </EditableScope>
  )
}
