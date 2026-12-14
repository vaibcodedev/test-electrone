import type { ExchangeRate, ExchangeRatesState } from '@shared/domain/exchange-rates'
import { T0 } from '@/lib/storybook/sample-data'

const HOUR = 3600_000

/** monobank's shape: a selling and a buying price for USD and EUR, one cross price for PLN and GBP. */
export const BANK_RATES: ExchangeRate[] = [
  { currency: 'EUR', sell: 48.65, buy: 49.351, source: 'monobank', fetchedAt: T0 - 2 * HOUR },
  { currency: 'GBP', sell: 59.2032, buy: 59.2032, source: 'monobank', fetchedAt: T0 - 2 * HOUR },
  { currency: 'PLN', sell: 11.0445, buy: 11.0445, source: 'monobank', fetchedAt: T0 - 2 * HOUR },
  { currency: 'USD', sell: 45.16, buy: 45.5602, source: 'monobank', fetchedAt: T0 - 2 * HOUR }
]

export const RATES_ON: ExchangeRatesState = {
  enabled: true,
  available: true,
  rates: BANK_RATES,
  error: null
}

export const RATES_EMPTY: ExchangeRatesState = { ...RATES_ON, rates: [] }

export const RATES_FAILED: ExchangeRatesState = {
  ...RATES_ON,
  error:
    'Не вдалося оновити курси: немає зв’язку з банком. Перевірте інтернет — Vault спробує ще раз пізніше'
}

export const RATES_OFF: ExchangeRatesState = { ...RATES_ON, enabled: false, rates: [] }

export const RATES_SANDBOX: ExchangeRatesState = { ...RATES_EMPTY, available: false }
