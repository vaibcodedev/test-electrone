import { eq } from 'drizzle-orm'
import type { Currency } from '@shared/domain/crm'
import type { Expense, MoneyByCurrency } from '@shared/domain/finance'
import {
  CENT,
  debtCharges,
  dayStart,
  dueLeft,
  kindField,
  type DebtSummary
} from '@shared/domain/debts'
import { paymentDate, scheduleStart, termsOf } from '@shared/domain/debt-estimates'
import {
  addMonths,
  type PlanContext,
  type PlanDebt,
  type PlanRepayment
} from '@shared/domain/plans'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import { fmtMoney } from '@shared/money'
import { debts } from '../../../db/schema'
import { addDays, now } from '../../../core/util'
import { add, monthKey } from '../money'
import { CHARGE_TITLE } from './model'
import { DebtsStore } from './store'

/** What the rest of Фінанси reads: plans, charges, repayments, the calendar, the summary. */
export abstract class DebtsReports extends DebtsStore {
  /**
   * What finance plans count from: open «Я винен» debts with the terms of their kind on today's balance (this month's
   * required payment and what is paid for it), and open «Мені винні» — shown, never counted as income.
   */
  forPlans(): { owe: PlanDebt[]; owed: PlanContext['owed'] } {
    const open = this.all().filter((d) => d.status === 'open')
    return {
      owe: open
        .filter((d) => d.direction === 'owe')
        .map((d) => ({
          ...termsOf(d),
          id: d.id,
          title: d.title,
          currency: d.currency,
          dueAt: kindField(d, 'dueAt'),
          required: d.required,
          // A payment inside the start balance is paid: the month never asks for it again.
          paidThisMonth: d.paidByStart
            ? Math.max(d.paidThisMonth, d.required ?? 0)
            : d.paidThisMonth,
          paidByStart: d.paidByStart
        })),
      owed: open
        .filter((d) => d.direction === 'owed')
        .map((d) => ({
          id: d.id,
          title: d.title,
          balance: d.balance,
          currency: d.currency,
          dueAt: kindField(d, 'dueAt')
        }))
    }
  }

  /**
   * Interest and fees of «Я винен» debts dated in [from, to], as read-only expense rows (category «interest»).
   * The month totals, the year chart, the weekly review and the «Витрати» list read them through `expensesIn`. A debt
   * in the trash still counts until it is deleted for good: the money was paid, past months must not change.
   */
  chargesIn(from: number, to: number): Expense[] {
    const rows = this.db.select().from(debts).where(eq(debts.direction, 'owe')).all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const created = new Map<string, number>()
    for (const list of entries.values()) for (const e of list) created.set(e.id, e.createdAt)
    return rows.flatMap((r) =>
      debtCharges(
        {
          id: r.id,
          title: r.title,
          direction: 'owe',
          currency: r.currency as Currency,
          startBalance: r.startBalance
        },
        entries.get(r.id) ?? []
      )
        .filter((c) => c.at >= from && c.at <= to)
        .map((c) => ({
          id: c.entryId,
          title: `${CHARGE_TITLE[c.kind]}: ${c.debtTitle}`,
          amount: c.amount,
          currency: c.currency,
          category: 'interest' as const,
          at: c.at,
          subscriptionId: null,
          regularMonth: null,
          debtId: c.debtId,
          note: '',
          createdAt: created.get(c.entryId) ?? c.at
        }))
    )
  }

  /**
   * Repayments of «Я винен» debts recorded or dated since `since` — every debt, closed or in the trash too: money paid
   * from a payoff plan's «Уже відкладено» is gone whatever happened to the debt later (finance plans).
   */
  repaymentsSince(since: number): PlanRepayment[] {
    const rows = this.db.select().from(debts).where(eq(debts.direction, 'owe')).all()
    const byId = new Map(rows.map((r) => [r.id, r]))
    const from = dayStart(since)
    return [...this.entriesOf(rows.map((r) => r.id)).values()]
      .flat()
      .filter((e) => e.kind === 'repay' && (e.createdAt >= since || e.at >= from))
      .sort((a, b) => a.at - b.at || a.createdAt - b.createdAt)
      .map((e) => {
        const d = byId.get(e.debtId)!
        return {
          id: e.id,
          debtId: e.debtId,
          debtTitle: d.title,
          currency: d.currency as Currency,
          at: e.at,
          amount: e.amount,
          charge: e.charge,
          spent: e.spent,
          spentCurrency: e.spentCurrency,
          forMonth: e.forMonth,
          createdAt: e.createdAt,
          trashed: d.deletedAt !== null
        }
      })
  }

  /**
   * Principal repaid on «Я винен» debts in [from, to], per currency — the weekly review. Never an expense: only the
   * interest part of a payment is (`chargesIn`). A debt in the trash counts until it is deleted for good.
   */
  repaidIn(from: number, to: number): MoneyByCurrency {
    const rows = this.db.select().from(debts).where(eq(debts.direction, 'owe')).all()
    const entries = this.entriesOf(rows.map((r) => r.id))
    const out: MoneyByCurrency = {}
    for (const r of rows)
      for (const e of this.ledgerOf(r, entries.get(r.id) ?? []).rows)
        if (e.kind === 'repay' && e.at >= from && e.at <= to && e.delta < 0)
          add(out, r.currency as Currency, -e.delta)
    return out
  }

  /**
   * Calendar: the monthly payment day of an open «Я винен» debt (done once that month's payment is recorded — this
   * month's in full — or is inside the start balance) and the due date of any open debt. Days up to the one the debt was
   * entered have no payment.
   */
  calendarFeed(from: number, to: number): CalendarItem[] {
    const items: CalendarItem[] = []
    const current = monthKey(now())
    const list = this.all()
    const entries = this.entriesOf(list.map((d) => d.id))
    for (const d of list) {
      if (d.status !== 'open') continue
      const route = `/finance/debts?open=${d.id}`
      const dueAt = kindField(d, 'dueAt')
      if (dueAt !== null && dueAt >= from && dueAt <= to)
        items.push({
          key: `debt-due:${d.id}`,
          source: 'finance',
          ref: { type: 'debt', id: d.id },
          route,
          title: `${d.direction === 'owe' ? 'Повернути борг' : 'Мають повернути'}: ${d.title}`,
          startAt: dueAt,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: false
        })
      const payDay = kindField(d, 'payDay')
      if (d.direction !== 'owe' || d.required === null || payDay === null) continue
      const startMonth = monthKey(d.startAt)
      const started = dayStart(d.startAt)
      const lastPay =
        d.kind === 'installment' && d.paymentsLeft !== null
          ? paymentDate(payDay, scheduleStart(d), d.paymentsLeft - 1)
          : dueAt
      const paidMonths = new Set(
        (entries.get(d.id) ?? [])
          .filter((e) => e.kind === 'repay')
          .map((e) => e.forMonth ?? monthKey(e.at))
      )
      for (let m = monthKey(from); ; m = addMonths(m, 1)) {
        const [y, mm] = m.split('-').map(Number)
        const day = new Date(
          y,
          mm - 1,
          Math.min(payDay, new Date(y, mm, 0).getDate()),
          12
        ).getTime()
        if (day > to) break
        // No payment day before the debt was entered (nor on that day): the same rule as «Прострочено».
        if (
          day < from ||
          dayStart(day) <= started ||
          (lastPay !== null && day > addDays(lastPay, 1))
        )
          continue
        // This month: done once its payment is paid in full, as the debt's page and «Прострочено» say; another
        // month — once anything was repaid for it.
        const paid =
          m === current
            ? (dueLeft(d) ?? 0) <= CENT
            : paidMonths.has(m) || (m === startMonth && d.startPaid)
        items.push({
          key: `debt-pay:${d.id}:${m}`,
          source: 'finance',
          ref: { type: 'debt', id: d.id },
          route,
          title: `Платіж за боргом: ${d.title}${m === current ? ` · ≈ ${fmtMoney(d.required, d.currency)}` : ''}`,
          startAt: day,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.finance,
          done: paid
        })
      }
    }
    return items
  }

  /**
   * Morning reminder: open «Я винен» debts whose monthly payment is due today and not paid yet, or that are due today.
   * A count only: names and sums of debts never go into a system notification.
   */
  dueToday(at: number): number {
    const d0 = new Date(at)
    const day = d0.getDate()
    const last = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate()
    const start = dayStart(at)
    let n = 0
    for (const d of this.all()) {
      if (d.status !== 'open' || d.direction !== 'owe') continue
      const dueAt = kindField(d, 'dueAt')
      const payDay = kindField(d, 'payDay')
      const left = dueLeft(d)
      const payToday =
        payDay !== null &&
        Math.min(payDay, last) === day &&
        left !== null &&
        left > CENT &&
        dayStart(d.startAt) < start
      if (payToday || (dueAt !== null && dayStart(dueAt) === start)) n++
    }
    return n
  }

  summary(): DebtSummary {
    const list = this.all()
    const open = list.filter((d) => d.status === 'open')
    const owe: MoneyByCurrency = {}
    const owed: MoneyByCurrency = {}
    const dueThisMonth: MoneyByCurrency = {}
    let next: DebtSummary['next'] = null
    for (const d of open) {
      add(d.direction === 'owe' ? owe : owed, d.currency, d.balance)
      if (d.direction !== 'owe') continue
      const left = dueLeft(d)
      if (left !== null && left > CENT) add(dueThisMonth, d.currency, left)
      if (d.nextDueAt !== null && (!next || d.nextDueAt < next.at)) {
        const dueAt = kindField(d, 'dueAt')
        const byDate = dueAt !== null && d.nextDueAt === dueAt && d.required === null
        // This month's payment: what is still left of it, not the whole one.
        const thisMonth = monthKey(d.nextDueAt) === monthKey(now())
        next = {
          id: d.id,
          title: d.title,
          at: d.nextDueAt,
          amount: byDate ? d.balance : thisMonth ? (dueLeft(d) ?? d.required) : d.required,
          currency: d.currency,
          overdue: d.overdue !== null && d.overdue.at === d.nextDueAt
        }
      }
    }
    return {
      count: open.length,
      owe,
      owed,
      dueThisMonth,
      next,
      closedCount: list.filter((d) => d.status !== 'open').length
    }
  }
}
