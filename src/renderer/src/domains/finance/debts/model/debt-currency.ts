import type { Currency } from '@shared/domain/crm'

export const CURRENCY_SIGN: Record<Currency, string> = {
  UAH: '₴',
  USD: '$',
  EUR: '€',
  PLN: 'zł',
  GBP: '£'
}
