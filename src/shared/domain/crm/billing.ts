/** Currencies and how work is paid: shared by CRM, freelance, finance and plans. */

export const CURRENCIES = ['USD', 'EUR', 'UAH', 'PLN', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]

/**
 * How work is paid:
 *  - fixed    — one price for the whole project, paid in stages (payments = этапы)
 *  - hourly   — tracked billable hours × rate
 *  - retainer — fixed fee per month (fixedPrice = monthly fee), from startAt
 *  - none     — own / free project, time tracking only
 */
export const BILLING_TYPES = ['fixed', 'hourly', 'retainer', 'none'] as const
export type BillingType = (typeof BILLING_TYPES)[number]

/** The billing type's name in the interface. */
export const BILLING_LABEL: Record<BillingType, string> = {
  fixed: 'Фіксована ціна',
  hourly: 'Погодинно',
  retainer: 'Ретейнер',
  none: 'Без оплати'
}

/**
 * A paid sum after the platform's fee — the one formula of «На руки» for Фінанси, a project's «Чисті» and income goals:
 * the fee is rounded to kopecks per payment, the net is what is left of it. Summing unrounded nets elsewhere drifted by
 * cents between the screens.
 */
export function afterFee(amount: number, feePercent: number): { fee: number; net: number } {
  const fee = Math.round(amount * feePercent) / 100
  return { fee, net: Math.round((amount - fee) * 100) / 100 }
}
