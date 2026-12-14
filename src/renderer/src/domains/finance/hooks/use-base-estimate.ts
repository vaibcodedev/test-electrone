import type { Currency } from '@shared/domain/crm'
import { ratesIn } from '@shared/domain/exchange-rates'
import { localDay, type RateSide } from '@shared/domain/finance'
import { useApi } from '@/api/query'
import { fmtMoney } from '@/lib/format/format'
import { dayText, rateText } from '@/lib/format/base-money'

/**
 * Under the amount of an expense or income in a foreign currency: what it is in the base currency of the sums
 * («≈ 5 000 ₴ за курсом на сьогодні: 41,6 ₴/$»). An older date says that the sums take the NBU's rate of that day.
 * null — the amount is in the base, or there is no amount yet.
 */
export function useBaseEstimate(
  amount: number | null,
  currency: Currency,
  at: number | null,
  side: RateSide
): string | null {
  const { data: settings } = useApi('plans', 'assumptions')
  const { data: bank } = useApi('rates', 'state')
  const base = settings?.baseCurrency
  if (!base || currency === base || !amount || amount <= 0) return null
  const day = at === null ? null : localDay(at)
  const yesterday = localDay(new Date().setDate(new Date().getDate() - 1))
  const later = day && day < yesterday ? ` У підсумках — за курсом НБУ на ${dayText(day)}.` : ''
  const rate = ratesIn(base, bank?.rates ?? []).find((r) => r.currency === currency)?.[side]
  if (!rate)
    return `У підсумках сума піде в ${base} за курсом на день операції — Vault підтягне його, щойно буде зв’язок з банком.`
  return `≈ ${fmtMoney(amount * rate, base)} за курсом на сьогодні: ${rateText(rate, currency, base)}.${later}`
}
