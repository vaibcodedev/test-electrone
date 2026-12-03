/** Income forecast and the suggestions for living limits and other spending. */

import type { Currency } from '../crm'
import { r2 } from '../debts'
import {
  monthlyAverage,
  regularOccurrences,
  type ExpenseCategory,
  type MoneyByCurrency
} from '../finance'
import { HISTORY_MIN, type IncomeMode, type PlanContext } from '../plans'
import { addTo, median } from './util'

/* ───────────── Income forecast ───────────── */

export interface IncomeForecast {
  /** What the person chose. */
  mode: IncomeMode
  /** What is used: own sum while there are fewer than 3 full months of history. */
  used: IncomeMode
  /** Full months of history behind the median (0–6). */
  historyMonths: number
  /** Each full month: contract income after the average withdrawal fee + one-off income. */
  months: { month: string; amounts: MoneyByCurrency; total: number }[]
  fees: { currency: Currency; share: number }[]
  /** The non-regular income per month that the plan counts on. */
  other: MoneyByCurrency
  /** Own mode without a sum: nothing is counted besides regular incomes. */
  ownMissing: boolean
  regular: { id: string; title: string; amount: number; currency: Currency }[]
}

/** Currencies of the income history the forecast would use (each needs its selling rate). */
export function historyCurrencies(ctx: PlanContext): Currency[] {
  if (ctx.incomeHistory.length < HISTORY_MIN || ctx.settings.incomeMode === 'own') return []
  return [
    ...new Set(
      ctx.incomeHistory.flatMap(
        (h) => [...Object.keys(h.contracts), ...Object.keys(h.oneOff)] as Currency[]
      )
    )
  ]
}

/**
 * The income besides regular ones. Median: of the monthly TOTALS in the base currency (a month with dollars and a
 * month with hryvnias are both «a month»); its currency split is the median month's own (two middle months —
 * their average), so the sum of the split is the median and no money is counted twice. `sell` — selling rates.
 */
export function forecastIncome(
  ctx: PlanContext,
  sell: (c: Currency) => number = () => 1
): IncomeForecast {
  const s = ctx.settings
  const base = s.baseCurrency
  const fee = (c: Currency): number =>
    Math.min(1, Math.max(0, ctx.withdrawalFees.find((f) => f.currency === c)?.share ?? 0))
  const months = ctx.incomeHistory.map((h) => {
    const amounts: MoneyByCurrency = {}
    for (const [c, v] of Object.entries(h.contracts) as [Currency, number][])
      addTo(amounts, c, v * (1 - fee(c)))
    for (const [c, v] of Object.entries(h.oneOff) as [Currency, number][]) addTo(amounts, c, v)
    const total = r2(
      (Object.entries(amounts) as [Currency, number][]).reduce(
        (a, [c, v]) => a + (c === base ? v : v * sell(c)),
        0
      )
    )
    return { month: h.month, amounts, total }
  })
  const enough = months.length >= HISTORY_MIN
  const used: IncomeMode = enough ? s.incomeMode : 'own'
  const other: MoneyByCurrency = {}
  const keep = (amounts: MoneyByCurrency, k = 1): void => {
    for (const [c, v] of Object.entries(amounts) as [Currency, number][])
      if (v > 0) addTo(other, c, v * k)
  }
  if (used === 'own') {
    if (s.incomeOwn) other[base] = r2(s.incomeOwn)
  } else if (used === 'last') {
    keep(months[months.length - 1].amounts)
  } else {
    const sorted = [...months].sort((a, b) => a.total - b.total)
    const mid = Math.floor(sorted.length / 2)
    if (sorted.length % 2) keep(sorted[mid].amounts)
    else {
      keep(sorted[mid - 1].amounts, 0.5)
      keep(sorted[mid].amounts, 0.5)
    }
  }
  const usedFees = [
    ...new Set(ctx.incomeHistory.flatMap((h) => Object.keys(h.contracts) as Currency[]))
  ]
    .map((c) => ({ currency: c, share: fee(c) }))
    .filter((f) => f.share > 0)
  return {
    mode: s.incomeMode,
    used,
    historyMonths: months.length,
    months,
    fees: usedFees,
    other,
    ownMissing: used === 'own' && !s.incomeOwn,
    // An average month: a weekly or daily income comes 4–5 or 20–31 times, the run counts each month's own days.
    regular: ctx.regularIncomes
      .filter((r) => r.active)
      .map((r) => ({
        id: r.id,
        title: r.title,
        amount: monthlyAverage(r, r.amount),
        currency: r.currency
      }))
  }
}

/* ───────────── Regular incomes month by month ───────────── */

const receivedKeys = (ctx: PlanContext): Set<string> =>
  new Set(ctx.current.receivedRegular.map((r) => `${r.id}|${r.key}`))

/**
 * What regular incomes add to a month: each occurrence of each switched-on income. The current month counts only what
 * is still to come — an occurrence received, or whose day passed unmarked, is not counted. Remembered per month: the
 * solver runs the same months many times.
 */
export function regularIncomeByMonth(
  ctx: PlanContext
): (month: string) => readonly { currency: Currency; amount: number }[] {
  const received = receivedKeys(ctx)
  const cache = new Map<string, { currency: Currency; amount: number }[]>()
  return (month) => {
    const hit = cache.get(month)
    if (hit) return hit
    const current = month === ctx.month
    const out: { currency: Currency; amount: number }[] = []
    for (const r of ctx.regularIncomes) {
      if (!r.active) continue
      for (const o of regularOccurrences(r, month))
        if (!(current && (received.has(`${r.id}|${o.key}`) || o.dueAt < ctx.now)))
          out.push({ currency: r.currency, amount: r.amount })
    }
    cache.set(month, out)
    return out
  }
}

/** This month's occurrences whose day passed without «Отримано»: not counted; one line per income, summed. */
export function missedRegularIncome(
  ctx: PlanContext
): { id: string; title: string; amount: number; currency: Currency }[] {
  const received = receivedKeys(ctx)
  return ctx.regularIncomes.flatMap((r) => {
    if (!r.active) return []
    const missed = regularOccurrences(r, ctx.month).filter(
      (o) => o.dueAt < ctx.now && !received.has(`${r.id}|${o.key}`)
    ).length
    return missed
      ? [{ id: r.id, title: r.title, amount: r2(r.amount * missed), currency: r.currency }]
      : []
  })
}

/* ───────────── Suggestions from history ───────────── */

export interface LivingSuggestion {
  limitId: string
  category: ExpenseCategory
  currency: Currency
  limit: number
  /** The typical month (median of the last 3 full months). */
  typical: number
  /** A rounded figure to offer as the new limit. */
  suggested: number
  months: { month: string; amount: number }[]
}

/** A round figure: hundreds from 1 000, tens below. */
const roundNice = (n: number): number =>
  n >= 1000 ? Math.round(n / 100) * 100 : Math.max(0, Math.round(n / 10) * 10)

/**
 * Limits that 3 full months of records keep missing the same way (all above or all below, by 10% or more): a figure to
 * offer. Never applied by itself. No records at all says nothing (purchases may simply not be written down).
 */
export function livingSuggestions(ctx: PlanContext): LivingSuggestion[] {
  const hist = ctx.livingHistory.slice(-3)
  if (hist.length < 3) return []
  return ctx.livingLimits.flatMap((l) => {
    const months = hist.map((h) => ({
      month: h.month,
      amount: r2(
        h.spent
          .filter((s) => s.category === l.category && s.currency === l.currency)
          .reduce((a, s) => a + s.amount, 0)
      )
    }))
    const values = months.map((m) => m.amount)
    const typical = median(values)
    if (typical <= 0) return []
    const above = values.every((v) => v > l.amount)
    const below = values.every((v) => v < l.amount)
    if (!above && !below) return []
    if (Math.abs(typical - l.amount) < Math.max(l.amount * 0.1, 1)) return []
    const suggested = roundNice(typical)
    if (suggested === l.amount) return []
    return [
      {
        limitId: l.id,
        category: l.category,
        currency: l.currency,
        limit: l.amount,
        typical,
        suggested,
        months
      }
    ]
  })
}

export interface OtherSuggestion {
  currency: Currency
  /** Median month of spending outside regular payments, limits and debts. */
  typical: number
  suggested: number
  months: { month: string; amount: number }[]
  /** Where it goes: average per month by category, the biggest first. */
  categories: { category: ExpenseCategory; average: number }[]
}

/** «Інші витрати» from history: needs 3 full months; per currency, never mixed. */
export function otherSuggestions(ctx: PlanContext): OtherSuggestion[] {
  const hist = ctx.otherHistory
  if (hist.length < HISTORY_MIN) return []
  const currencies = new Set(hist.flatMap((h) => h.spent.map((s) => s.currency)))
  return [...currencies].flatMap((c) => {
    const months = hist.map((h) => ({
      month: h.month,
      amount: r2(h.spent.filter((s) => s.currency === c).reduce((a, s) => a + s.amount, 0))
    }))
    const typical = median(months.map((m) => m.amount))
    if (typical <= 0) return []
    const byCat = new Map<ExpenseCategory, number>()
    for (const h of hist)
      for (const s of h.spent)
        if (s.currency === c) byCat.set(s.category, (byCat.get(s.category) ?? 0) + s.amount)
    const categories = [...byCat.entries()]
      .map(([category, sum]) => ({ category, average: r2(sum / hist.length) }))
      .filter((x) => x.average > 0)
      .sort((a, b) => b.average - a.average)
      .slice(0, 4)
    return [{ currency: c, typical, suggested: roundNice(typical), months, categories }]
  })
}
