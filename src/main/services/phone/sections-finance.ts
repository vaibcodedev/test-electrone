/**
 * Фінанси for the phone, counted exactly as the app's pages count them: the same API methods (MonthReport for the
 * month totals, `finance.incomes` / `finance.income` for «Доходи», `finance.expenses` for «Витрати», `debts.list`
 * with the balance derived from the history, the Фінплани engine over `plans.context`). The phone only shows numbers.
 */
import { EXPENSE_CATEGORY_LABEL, type MonthReport } from '@shared/domain/finance'
import type { SectionData } from '@shared/domain/phone/snapshot'
import { forecastPlans, type PlanResult } from '@shared/domain/plan-engine'
import { addMonths, monthEnd, monthOf } from '@shared/domain/plans/months'
import { log } from '../../core/logger'
import { debtHistory, livingMonths, platformBalances, withdrawalsIn } from './sections-money'
import { pageAll, type PhoneSources } from './sources'

type S = PhoneSources

/** Month totals for the last 12 months; records for the last 24. */
export const SUMMARY_MONTHS = 12
export const RECORD_MONTHS = 24

export type FinanceMonths = SectionData<'income'>['months']

const monthStart = (month: string): number => monthEnd(addMonths(month, -1)) + 1

function recordRange(now: number): { from: number; to: number } {
  const current = monthOf(now)
  return { from: monthStart(addMonths(current, 1 - RECORD_MONTHS)), to: monthEnd(current) }
}

const summary = (r: MonthReport): FinanceMonths[number] => ({
  month: r.month,
  incomeTotal: r.incomeTotal,
  contracts: r.net,
  otherIncome: r.otherIncome,
  expenses: r.expenses,
  creditPurchases: r.creditPurchases,
  profit: r.profit,
  expensesByCategory: r.expensesByCategory.map((c) => ({
    category: c.category,
    amount: c.amount,
    currency: c.currency
  })),
  inBase: {
    base: r.inBase.base,
    income: r.inBase.income.total,
    spent: r.inBase.spent.total,
    profit: r.inBase.profit.total,
    unrated: { income: r.inBase.income.pending, spent: r.inBase.spent.pending },
    byCategory: r.inBase.byCategory.map((c) => ({ category: c.category, total: c.money.total }))
  }
})

/** The month reports, newest first. */
export async function financeMonths(src: S, now: number): Promise<FinanceMonths> {
  const current = monthOf(now)
  const out: FinanceMonths = []
  for (let i = 0; i < SUMMARY_MONTHS; i++)
    out.push(summary(await src.finance.month({ month: addMonths(current, -i) })))
  return out
}

export async function incomeSection(
  src: S,
  now: number,
  months: FinanceMonths
): Promise<SectionData<'income'>> {
  const range = recordRange(now)
  const other = (await src.finance.incomes(range)).map((i) => ({
    id: i.id,
    title: i.title,
    amount: i.amount,
    currency: i.currency,
    kind: i.kind,
    at: i.at,
    note: i.note
  }))
  const contracts = (await src.finance.income(range)).map((r) => ({
    id: r.paymentId,
    projectTitle: r.projectTitle,
    clientName: r.clientName,
    platformName: r.platformName,
    gross: r.gross,
    fee: r.fee,
    net: r.net,
    currency: r.currency,
    paidAt: r.paidAt
  }))
  const regular = (await src.finance.regularIncomes()).map((r) => ({
    id: r.id,
    updatedAt: r.updatedAt,
    title: r.title,
    amount: r.amount,
    currency: r.currency,
    kind: r.kind,
    period: r.period,
    day: r.day,
    weekday: r.weekday,
    everyWeeks: r.everyWeeks,
    weekdaysOnly: r.weekdaysOnly,
    active: r.active,
    startedAt: r.startedAt,
    note: r.note
  }))
  // The page's «Регулярні доходи на <місяць>» for every month the phone can switch to.
  const regularMonths: NonNullable<SectionData<'income'>['regularMonths']> = []
  for (const m of months)
    regularMonths.push({
      month: m.month,
      rows: (await src.finance.regularIncomeMonth({ month: m.month })).map((r) => ({
        id: r.id,
        key: r.key,
        dueAt: r.dueAt,
        received: r.incomeId !== null,
        amount: r.receivedAmount,
        currency: r.receivedCurrency
      }))
    })
  const rates = ((await src.rates?.state())?.rates ?? []).map((r) => ({
    currency: r.currency,
    sell: r.sell,
    buy: r.buy
  }))
  return {
    months,
    other,
    contracts,
    regular,
    regularMonths,
    withdrawals: await withdrawalsIn(src, range),
    platforms: await platformBalances(src),
    ...(rates.length ? { rates } : {})
  }
}

/** `debtNames` — the Борги section goes too; otherwise interest rows don't carry the debt's name («Відсотки: Банк»). */
export async function expensesSection(
  src: S,
  now: number,
  months: FinanceMonths,
  debtNames: boolean
): Promise<SectionData<'expenses'>> {
  const items = (await src.finance.expenses(recordRange(now))).map((e) => ({
    id: e.id,
    title: e.debtId !== null && !debtNames ? EXPENSE_CATEGORY_LABEL.interest : e.title,
    amount: e.amount,
    currency: e.currency,
    category: e.category,
    at: e.at,
    note: e.note,
    regular: e.subscriptionId !== null,
    debt: e.debtId !== null
  }))
  // The access a payment is for (`credential`) and its page link stay on the computer.
  const regular = (await src.finance.subscriptions()).map((s) => ({
    id: s.id,
    title: s.title,
    amount: s.amount,
    currency: s.currency,
    period: s.period,
    billingDay: s.billingDay,
    billingMonth: s.billingMonth,
    category: s.category,
    active: s.active,
    essential: s.essential,
    ownExpense: s.ownExpense,
    note: s.note,
    updatedAt: s.updatedAt,
    startedAt: s.startedAt
  }))
  // The page's «Регулярні платежі на <місяць>» for every month the phone can switch to.
  const regularMonths: NonNullable<SectionData<'expenses'>['regularMonths']> = []
  for (const m of months)
    regularMonths.push({
      month: m.month,
      rows: (await src.finance.subscriptionMonth({ month: m.month })).map((r) => ({
        id: r.id,
        dueAt: r.dueAt,
        paid: r.expenseId !== null,
        paidAmount: r.paidAmount
      }))
    })
  return { months, items, regular, regularMonths, living: await livingMonths(src, months) }
}

export async function debtsSection(src: S): Promise<SectionData<'debts'>> {
  const s = await src.debts.summary()
  const debts = await pageAll((q) => src.debts.list({ ...q, status: 'all' }))
  const items: SectionData<'debts'>['items'] = []
  for (const d of debts)
    items.push({
      id: d.id,
      updatedAt: d.updatedAt,
      title: d.title,
      direction: d.direction,
      kind: d.kind,
      currency: d.currency,
      balance: d.balance,
      startBalance: d.startBalance,
      status: d.status,
      closedAt: d.closedAt,
      dueAt: d.dueAt,
      payDay: d.payDay,
      rate: d.rate,
      ratePeriod: d.ratePeriod,
      minPayment: d.minPayment,
      required: d.required,
      paidThisMonth: d.paidThisMonth,
      nextDueAt: d.nextDueAt,
      overdue: d.overdue,
      charged: d.charged,
      note: d.note,
      minPercent: d.minPercent,
      graceUntil: d.graceUntil,
      paymentsLeft: d.paymentsLeft,
      monthlyFee: d.monthlyFee,
      feeStopsEarly: d.feeStopsEarly,
      history: await debtHistory(src, d.id)
    })
  return {
    summary: {
      count: s.count,
      owe: s.owe,
      owed: s.owed,
      dueThisMonth: s.dueThisMonth,
      next: s.next
        ? {
            title: s.next.title,
            at: s.next.at,
            amount: s.next.amount,
            currency: s.next.currency,
            overdue: s.next.overdue
          }
        : null
    },
    items
  }
}

/**
 * Plans with the forecast Фінплани shows (status, saved, monthly…), counted here by the shared engine. `debts` off — no
 * debt payoff plan: its target and monthly sum are the debts' (phoneSafe hides the debts themselves).
 */
export async function plansSection(src: S, debts = true): Promise<SectionData<'plans'>> {
  const plans = (await pageAll((q) => src.plans.list(q))).filter(
    (p) => debts || p.kind !== 'payoff'
  )
  let results = new Map<string, PlanResult>()
  let base = 'UAH'
  let deficit: SectionData<'plans'>['deficit'] = null
  try {
    const f = forecastPlans(await src.plans.context())
    results = new Map(f.plans.map((r) => [r.id, r]))
    base = f.base
    deficit = f.deficit
  } catch (e) {
    // The plans still go to the phone, without the numbers.
    log.warn('[phone] plan forecast', e instanceof Error ? e.message : String(e))
  }
  const items = plans.map((p) => {
    const r = results.get(p.id)
    return {
      id: p.id,
      updatedAt: p.updatedAt,
      title: p.title,
      kind: p.kind,
      note: p.note,
      currency: r?.currency ?? p.currency,
      start: r?.start ?? p.startMonth,
      deadline: p.deadline,
      status: r?.status ?? 'unknown',
      problem: r?.problem ?? null,
      target: r?.target ?? p.amount ?? 0,
      saved: r?.saved ?? p.saved,
      need: r?.need ?? 0,
      monthly: r?.monthly ?? 0,
      shortfall: r?.shortfall ?? 0,
      reachedAt: r?.reachedAt ?? null,
      month: r?.month ?? null,
      own: {
        amount: p.amount,
        cushionMonths: p.cushionMonths,
        currency: p.currency,
        startMonth: p.startMonth,
        debtOrder: p.debtOrder
      }
    }
  })
  return { base, deficit, items }
}
