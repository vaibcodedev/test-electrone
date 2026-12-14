import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { Switch } from '@/components/ui/switch'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { RatesTable } from '../rates-table'
import { RefreshRatesButton } from '../refresh-rates-button'

/**
 * «Налаштування → Курси валют»: whether Vault takes the latest rates from a bank by itself, what it has now and
 * «Оновити зараз». Off — no request at all, and no bank rate is offered in plans or the withdrawal form.
 */
export function RatesSettingsCard(): ReactElement | null {
  const { data: state } = useApi('rates', 'list')
  const save = useApiMutation('settings', 'update')
  if (!state) return null
  const on = state.enabled
  return (
    <SettingsSection
      id="rates"
      title="Курси валют"
      hint="Vault сам бере курси купівлі й продажу з monobank (коли він не відповідає — офіційний курс НБУ) раз на кілька годин і підставляє їх у фінплани та у форму виплати. Банку йде лише запит списку курсів — без ваших даних. Курс, який ви вказали самі, завжди головніший."
    >
      <SettingsRow
        label="Підтягувати курси автоматично"
        hint="Вимкнено — жодних запитів до банку: лише ваші курси й курс минулої виплати"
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
                (state.rates.length ? 'Оновлюються самі кожні 6 годин' : 'Ще не завантажені'))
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
