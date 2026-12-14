import type { Subscription } from '@shared/domain/finance'
import { shortTitle } from '@/lib/format/short-title'

export const CARD_TITLE = 'font-display text-heading text-foreground'
/** A header action that goes under the title in a narrow card, instead of squeezing a long title into a column. */
export const CARD_ACTION_STACK =
  '@max-md/card-header:col-start-1 @max-md/card-header:row-start-2 @max-md/card-header:justify-self-start'

/**
 * Removal is permanent (unlike «У кошик»), and the confirm says so — and what stays: past expenses, and the access it
 * paid for (it lives on without the payment line).
 */
export function removeSubText(s: Pick<Subscription, 'credential'>): string {
  const base =
    'Платіж буде видалено без можливості відновлення. Минулі витрати за ним залишаться в історії.'
  return s.credential
    ? `${base} Доступ «${shortTitle(s.credential.label)}» лишиться, але без цього платежу.`
    : base
}

/**
 * Rows a month's table (incomes, expenses, regular payments) shows before «Показати ще»: a month of hundreds of rows
 * rendered whole froze the page for a second on every dialog and tick.
 */
export const TABLE_FIRST = 20
