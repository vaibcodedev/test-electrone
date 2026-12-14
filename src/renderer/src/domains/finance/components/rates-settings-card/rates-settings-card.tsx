import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { RatesTable } from '../rates-table'
import { RefreshRatesButton } from '../refresh-rates-button'

/**
 * «Налаштування → Курси валют»: whether Vault takes the latest rates from a bank by itself, what it has now and
 * «Оновити зараз». Off — no request at all, and no bank rate is offered in plans or the withdrawal form; records in a
 * foreign currency get no new rate either (sums show them apart, «без курсу»).
 */
export function RatesSettingsCard(): ReactElement | null {
  const { data: state } = useApi('rates', 'state')
  const save = useApiMutation('settings', 'update')
  if (!state) return null
  const on = state.enabled
  return (
    <SettingsSection
      id="rates"
      title="Курси валют"
      hint="Vault сам бере курси купівлі й продажу з monobank (якщо він не відповідає — офіційний курс НБУ) кожні 6 годин і підставляє їх у фінплани й форму виплати. Банк отримує лише запит списку курсів, без ваших даних. Ваш власний курс завжди головніший."
    >
      <SettingsRow
        label="Підсумки в одній валюті"
        hint="Доходи, витрати й прибуток у Фінансах — одним числом у базовій валюті фінпланів. Кожна сума в іншій валюті перераховується за курсом дня операції: сьогодні й учора — за курсом банку, раніше — за офіційним курсом НБУ на ту дату. Курс запам’ятовується в записі й потім не змінюється. Поки курсу немає (не було зв’язку), сума показується окремо з позначкою «без курсу»."
      >
        {null}
      </SettingsRow>
      <SettingsRow
        label="Підтягувати курси автоматично"
        hint="Вимкнено — жодних запитів до банку: лише ваші курси й курс минулої виплати; нові записи в іншій валюті лишаються без курсу"
      >
        {(id) => (
          <Switch
            id={id}
            data-auto-rates
            checked={on}
            onCheckedChange={(autoRates) => save.mutate({ autoRates })}
          />
        )}
      </SettingsRow>
      <SettingsRow
        label="Курси зараз"
        hint={
          !state.available
            ? 'У тестовому режимі курси не підтягуються'
            : !on
              ? 'Увімкніть, щоб бачити курси банку'
              : (state.error ??
                (state.rates.length
                  ? 'Оновлюються самі кожні 6 годин'
                  : 'Курсів ще немає — натисніть «Оновити зараз»'))
        }
      >
        <RefreshRatesButton
          disabledReason={
            !state.available
              ? 'У тестовому режимі курси не підтягуються'
              : !on
                ? 'Спершу увімкніть «Підтягувати курси автоматично»'
                : undefined
          }
        />
      </SettingsRow>
      {on && state.rates.length > 0 && <RatesTable rates={state.rates} />}
    </SettingsSection>
  )
}
