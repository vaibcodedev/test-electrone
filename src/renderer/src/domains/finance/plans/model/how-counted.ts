import type { Currency } from '@shared/domain/crm'
import { type PlanContext } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { money } from './labels'

export const joinMoney = (rows: { title: string; amount: number; currency: Currency }[]): string =>
  rows.map((r) => `${r.title} ${money(r.amount, r.currency)}`).join(', ')

/**
 * «Скільки є зараз» less every plan's «Уже відкладено», per currency: what may be left for the rest of the month. Offered
 * on a click only — the person knows what of it is really for this month.
 */
export function fromBalances(
  ctx: PlanContext,
  f: PlanForecast
): { currency: Currency; amount: number }[] {
  const by = new Map<Currency, number>()
  for (const b of ctx.balances) by.set(b.currency, (by.get(b.currency) ?? 0) + b.amount)
  // What each plan has put aside now (its «Уже відкладено» with the contributions), in its own currency.
  // Unknown without a rate: the stored figure then (more is left out, never less).
  for (const r of f.plans) {
    const put = r.savedField ?? ctx.plans.find((p) => p.id === r.id)?.saved ?? 0
    if (put > 0 && by.has(r.savedCurrency))
      by.set(r.savedCurrency, (by.get(r.savedCurrency) ?? 0) - put)
  }
  return [...by]
    .map(([currency, v]) => ({ currency, amount: Math.max(0, Math.floor(v)) }))
    .filter((x) => x.amount > 0)
}

export const joinAmounts = (rows: { currency: Currency; amount: number }[]): string =>
  rows.map((h) => money(h.amount, h.currency)).join(' + ')
