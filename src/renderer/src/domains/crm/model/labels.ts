import { fmtDayFull, fmtMoney, fmtMoneyCompact, fmtPercent, plural } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import type { StatusTone } from '@/lib/ui/status-tone'
import type {
  BillingType,
  ClientStatus,
  Currency,
  PaymentStatus,
  ProjectSummary
} from '@shared/domain/crm'

export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  lead: 'Потенційний',
  active: 'Активний',
  paused: 'На паузі',
  archived: 'В архіві',
  avoid: 'Не працювати'
}

/** Client card badge; «Активний» is the usual state and gets none, «Не працювати» has AvoidBadge. */
export const CLIENT_STATUS_BADGE: Partial<Record<ClientStatus, StatusTone>> = {
  lead: 'info',
  paused: 'warn',
  archived: 'soft'
}

/** One-line hint per billing type in the picker: short enough to never wrap next to the label. */
export const BILLING_HINT: Record<BillingType, string> = {
  fixed: 'за весь проєкт',
  hourly: 'ставка за годину',
  retainer: 'щомісячна сума',
  none: 'лише облік часу'
}

/** Label of the amount field that follows the billing type; «Без оплати» has none. */
export const BILLING_AMOUNT_LABEL: Record<BillingType, string | null> = {
  fixed: 'Вартість проєкту',
  hourly: 'Ставка за годину',
  retainer: 'Ретейнер на місяць',
  none: null
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  expected: 'Очікується',
  invoiced: 'Рахунок виставлено',
  paid: 'Оплачено',
  cancelled: 'Скасовано'
}

/** «No platform» in filters, selects and the record view. */
export const NO_PLATFORM = 'Без платформи'

/** Empty money and time in the project header and in project rows: the same words in both places. */
export const PRICE_MISSING = 'вартість не вказана'
export const RETAINER_MISSING = 'суму не вказано'
export const NOT_TRACKED = 'ще не відстежено'

/** Share of a total for a bar caption, capped at 100%: the excess is said in words next to it. */
export const share = (value: number, total: number): string =>
  fmtPercent(Math.min(100, Math.round((value / total) * 100)))

/**
 * Paid in currencies other than the project's: never converted, so they are not in the progress, «Залишилося
 * отримати» or the rate — shown beside them as they are.
 */
export const otherPaid = (p: ProjectSummary): [Currency, number][] =>
  moneyEntries(p.paid).filter(([c]) => c !== p.currency)

/** «оплати в EUR не враховано» — the note next to project-currency figures when other currencies were paid. */
export function otherPaidNote(p: ProjectSummary): string | null {
  const other = otherPaid(p)
  return other.length ? `оплати в ${other.map(([c]) => c).join(', ')} не враховано` : null
}

/** «Оплачено 50%» — the bar of a fixed price (fixedPrice > 0); counted in the project's currency only. */
export const paidShareLabel = (p: ProjectSummary): string =>
  `Оплачено ${share(p.paidAmount, p.fixedPrice)}${otherPaid(p).length ? ` (у ${p.currency})` : ''}`

/** «Відпрацьовано 15% бюджету» — the bar of an hourly budget (budgetHours > 0). */
export const budgetShareLabel = (p: ProjectSummary): string =>
  `Відпрацьовано ${share(p.trackedMinutes, p.budgetHours * 60)} бюджету`

/**
 * The terms of a project in a row's second line, lowercase after «клієнт ·»: «фіксована ціна», «погодинно,
 * 40,00 USD/год», «ретейнер, 800,00 USD/міс», «без оплати»; a missing rate or fee is said in words.
 */
export function billingTerms(p: ProjectSummary): string {
  if (p.billing === 'hourly')
    return `погодинно, ${p.rate > 0 ? `${fmtMoney(p.rate, p.currency)}/год` : 'ставку не вказано'}`
  if (p.billing === 'retainer')
    return p.fixedPrice > 0
      ? `ретейнер, ${fmtMoneyCompact(p.fixedPrice, p.currency)}/міс`
      : 'ретейнер, суму не вказано'
  return p.billing === 'fixed' ? 'фіксована ціна' : 'без оплати'
}

/** «нараховано за 3 місяці» — retainer months billed so far. */
export function retainerMonthsLabel(n: number): string {
  return `нараховано за ${n} ${plural(n, ['місяць', 'місяці', 'місяців'])}`
}

/** «На паузі: нарахування зупинено з 10 березня» — a paused retainer (main stamps the moment of pausing). */
export function retainerPausedLabel(p: Pick<ProjectSummary, 'status' | 'pausedAt'>): string | null {
  return p.status === 'paused' && p.pausedAt !== null
    ? `На паузі: нарахування зупинено з ${fmtDayFull(p.pausedAt)}`
    : null
}
