import type { Currency } from '@shared/domain/crm'
import { pairRate, RATE_SOURCE_LABEL } from '@shared/domain/exchange-rates'
import { useApi } from '@/api/query'

/**
 * The rate a new withdrawal starts from — never a made-up 1: the last real rate of this pair (every withdrawal, newest
 * first; 1 between two currencies is the old default, not a rate), otherwise the bank's latest one (none while
 * «Підтягувати курси автоматично» is off), otherwise empty. `hint` says where it came from.
 */
export function useDefaultRate(
  currency: Currency,
  receivedCurrency: Currency
): { rate: number | null; hint: string | undefined } {
  const { data: history = [] } = useApi('finance', 'withdrawals')
  const { data: bank } = useApi('rates', 'state')
  if (currency === receivedCurrency) return { rate: null, hint: undefined }
  const last = history.find(
    (x) =>
      x.currency === currency &&
      x.receivedCurrency === receivedCurrency &&
      x.rate > 0 &&
      x.rate !== 1
  )?.rate
  if (last !== undefined) return { rate: last, hint: 'Як у минулій виплаті' }
  const rates = bank?.rates ?? []
  const fromBank = pairRate(rates, currency, receivedCurrency)
  const source = rates.find(
    (r) => r.currency === (currency === 'UAH' ? receivedCurrency : currency)
  )?.source
  if (fromBank === null || !source) return { rate: null, hint: undefined }
  return {
    rate: fromBank,
    hint: `Курс ${RATE_SOURCE_LABEL[source]} — у вашого банку може відрізнятися`
  }
}
