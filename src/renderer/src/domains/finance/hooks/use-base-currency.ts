import type { Currency } from '@shared/domain/crm'
import { useApi } from '@/api/query'

/**
 * The currency a money record starts in: `own` — the record being edited; a new one — the base currency of the sums
 * (Фінплани → базова валюта), UAH until it is known. One default for every «Нова …» dialog of Фінанси, so an expense
 * doesn't open in USD and an income in UAH.
 */
export function useBaseCurrency(own?: Currency): Currency {
  const { data } = useApi('plans', 'assumptions')
  return own ?? data?.baseCurrency ?? 'UAH'
}
