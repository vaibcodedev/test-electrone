/** Rates, income and «Гроші на витрати» resolved once per forecast; how far it runs. */

import type { Currency } from '../crm'
import { CENT, r2 } from '../debts'
import { scheduleStart } from '../debt-estimates'
import { inHandOf, monthDiff, monthOf, type PlanContext, type PlanRepayment } from '../plans'
import { forecastIncome, regularIncomeByMonth } from './income'
import { resolveRates, type ResolvedRate } from './rates'
import type { Prepared } from './state'

export function prepare(ctx: PlanContext, rates: ResolvedRate[]): Prepared {
  const base = ctx.settings.baseCurrency
  const rate = (c: Currency, side: 'sell' | 'buy'): number => {
    if (c === base) return 1
    const r = rates.find((x) => x.currency === c)
    // Only reached once every needed rate is set; a currency that is never bought never asks for `buy`.
    return (side === 'sell' ? r?.sell : (r?.buy ?? r?.sell)) ?? 1
  }
  const today = new Date(ctx.now)
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const sell = (c: Currency): number => rate(c, 'sell')
  return {
    ctx,
    base,
    sell,
    buy: (c) => rate(c, 'buy'),
    income: forecastIncome(ctx, sell),
    regularIncome: regularIncomeByMonth(ctx),
    monthlyRegular: ctx.regularPayments.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      currency: s.currency,
      period: s.period,
      essential: s.essential,
      monthly: s.period === 'yearly' ? r2(s.amount / 12) : s.amount
    })),
    day: today.getDate(),
    rest: (days - today.getDate() + 1) / days,
    inHand: handLeft(
      ctx,
      (c) => rate(c, 'sell'),
      (c) => rate(c, 'buy')
    )
  }
}

/**
 * What left the money in hand since «Гроші на витрати до кінця місяця» were stated (no time — from an older build — the
 * whole month), and doesn't shrink what the month still needs: contributions to plans, and repayments of debts beyond
 * their required payment (a repayment of a debt with no monthly payment, or of a debt already closed, is all beyond it).
 * Whatever money it really came from, it is taken off the money in hand: more is taken off, never less.
 */
export function handOutflows(ctx: PlanContext): { currency: Currency; amount: number }[] {
  const base = ctx.settings.baseCurrency
  const since = ctx.settings.inHandAt ?? null
  const fresh = (x: { at: number; createdAt: number }): boolean =>
    monthOf(x.at) === ctx.month && (since === null || x.createdAt > since)
  const out: { currency: Currency; amount: number }[] = []
  for (const c of ctx.contributions ?? [])
    if (fresh(c)) out.push({ currency: c.currency, amount: c.amount })
  const outflow = (r: PlanRepayment, share: number): void => {
    out.push(
      r.spentCurrency === base && r.spent
        ? { currency: base, amount: r.spent * share }
        : { currency: r.currency, amount: r.amount * share }
    )
  }
  // Only a payment for this month can be its required payment: one for another month (a late one, a prepayment) shrinks
  // no need of this month — it is all outflow.
  const byDebt = new Map<string, PlanRepayment[]>()
  for (const r of ctx.repayments ?? []) {
    if (!fresh(r)) continue
    if ((r.forMonth ?? monthOf(r.at)) !== ctx.month) outflow(r, 1)
    else byDebt.set(r.debtId, [...(byDebt.get(r.debtId) ?? []), r])
  }
  for (const [id, list] of byDebt) {
    const d = ctx.debts.find((x) => x.id === id)
    const paid = list.reduce((a, r) => a + r.amount, 0)
    // A payment inside the start balance (`paidByStart`) left nothing required this month: all of it is beyond.
    const above =
      !d || d.required === null || d.paidByStart
        ? paid
        : Math.min(paid, Math.max(0, d.paidThisMonth - d.required))
    if (above <= CENT || paid <= 0) continue
    for (const r of list) outflow(r, above / paid)
  }
  return out
}

/**
 * «Гроші на витрати до кінця місяця» less what left that money since they were stated (`handOutflows`): it is no longer
 * for the rest of the month. Another currency takes its own money first, then the base one (valued at the buying rate)
 * and the rest (at the selling one): more is taken off, never less.
 */
function handLeft(
  ctx: PlanContext,
  sell: (c: Currency) => number,
  buy: (c: Currency) => number
): { currency: Currency; amount: number }[] {
  const base = ctx.settings.baseCurrency
  const hand = new Map(inHandOf(ctx.settings, ctx.month).map((h) => [h.currency, h.amount]))
  if (!hand.size) return []
  for (const c of handOutflows(ctx)) {
    let left = c.amount
    const own = Math.min(hand.get(c.currency) ?? 0, left)
    if (own > 0) hand.set(c.currency, r2((hand.get(c.currency) ?? 0) - own))
    left -= own
    let value = c.currency === base ? left : left * buy(c.currency)
    for (const cur of [base, ...[...hand.keys()].filter((x) => x !== base)]) {
      if (value <= CENT) break
      const have = hand.get(cur) ?? 0
      if (have <= CENT) continue
      const units = Math.min(have, cur === base ? value : value / sell(cur))
      hand.set(cur, r2(have - units))
      value -= cur === base ? units : units * sell(cur)
    }
  }
  return [...hand]
    .filter(([, amount]) => amount > CENT)
    .map(([currency, amount]) => ({ currency, amount }))
}

/**
 * What is left of «Гроші на витрати до кінця місяця» now (main keeps it when they are set again without touching a
 * currency). null — a rate it needs is missing.
 */
export function inHandLeftNow(ctx: PlanContext): { currency: Currency; amount: number }[] | null {
  const base = ctx.settings.baseCurrency
  const out = handOutflows(ctx)
  const needs = new Set<Currency>([
    ...inHandOf(ctx.settings, ctx.month).map((h) => h.currency),
    ...out.map((o) => o.currency)
  ])
  needs.delete(base)
  const rates = resolveRates(ctx, [...needs], new Set())
  if (out.length && rates.some((r) => r.sell === null)) return null
  return prepare(ctx, rates).inHand
}

/**
 * The last month something changes the money by itself: a debt's due month, an installment's last payment, a card's
 * grace end (+1 for its lump), a regular payment's start. The forecast runs at least that far — a shortfall there must
 * be seen by every plan before it, whatever their deadlines.
 */
export function eventsUntil(ctx: PlanContext): number {
  let last = 0
  const at = (ts: number | null): void => {
    if (ts !== null) last = Math.max(last, monthDiff(ctx.month, monthOf(ts)))
  }
  for (const d of ctx.debts) {
    at(d.dueAt)
    if (d.kind === 'card' && d.graceUntil !== null)
      last = Math.max(last, monthDiff(ctx.month, monthOf(d.graceUntil)) + 1)
    if (d.kind === 'installment' && d.paymentsLeft !== null)
      last = Math.max(last, monthDiff(ctx.month, monthOf(scheduleStart(d))) + d.paymentsLeft + 1)
  }
  for (const s of ctx.regularPayments) at(s.startedAt)
  return last
}
