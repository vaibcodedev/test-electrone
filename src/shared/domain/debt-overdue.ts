/**
 * «Прострочено» for a debt — the same rule as regular payments (`shared/due.ts`): a term is a date, missed once its day
 * is over, so the payment day itself is still on time. Only open debts; a closed or overpaid one owes nothing.
 *
 * Two kinds of terms:
 *  - «Повернути до» (`dueAt`, both directions): the day passed and the debt is still open;
 *  - the monthly payment of «Я винен» (`payDay` + a required payment): this month's payment day passed and the month's
 *    payment isn't paid in full (`dueLeft`); before this month's day — the previous month's payment day, if nothing was
 *    repaid for that month (even when this month's payment is already paid early). A month paid already (or paid inside «Станом на») is never overdue; a payment day before the
 *    debt was entered, or after an installment's last scheduled payment, is no term at all.
 */
import { CENT, dayStart, dueLeft, kindField, type Debt, type DebtEntry } from './debts'
import { paymentDate, scheduleStart } from './debt-estimates'
import { isOverdue } from '../due'

export type DebtOverdue = NonNullable<Debt['overdue']>

type OverdueInput = Pick<
  Debt,
  | 'status'
  | 'direction'
  | 'kind'
  | 'required'
  | 'paidThisMonth'
  | 'paidByStart'
  | 'startAt'
  | 'startPaid'
  | 'payDay'
  | 'dueAt'
  | 'paymentsLeft'
>

const monthOf = (ts: number): string => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** A date-only term missed by `at`: its day is over (`shared/due.ts`). */
const missed = (ts: number, at: number): boolean => isOverdue(dayStart(ts), false, at)

/** The month each repayment counts for («за місяць» or its date) — what the calendar marks as paid. */
export function repaidMonths(
  entries: readonly Pick<DebtEntry, 'kind' | 'at' | 'forMonth'>[]
): Set<string> {
  return new Set(entries.filter((e) => e.kind === 'repay').map((e) => e.forMonth ?? monthOf(e.at)))
}

/** The earliest missed term of a debt at `at`; null — nothing is overdue. */
export function debtOverdue(
  d: OverdueInput,
  repaid: ReadonlySet<string>,
  at: number
): DebtOverdue | null {
  if (d.status !== 'open') return null
  const found: DebtOverdue[] = []
  const dueAt = kindField(d, 'dueAt')
  if (dueAt !== null && missed(dueAt, at)) found.push({ at: dueAt, what: 'due' })

  const payDay = kindField(d, 'payDay')
  const left = dueLeft(d)
  if (d.direction === 'owe' && payDay !== null && left !== null) {
    const now = new Date(at)
    const started = dayStart(d.startAt)
    const lastPay =
      d.kind === 'installment' && d.paymentsLeft !== null
        ? paymentDate(payDay, scheduleStart(d), d.paymentsLeft - 1)
        : dueAt
    const scheduled = (day: number): boolean =>
      dayStart(day) > started && (lastPay === null || dayStart(day) <= dayStart(lastPay))
    const thisDay = paymentDate(payDay, new Date(now.getFullYear(), now.getMonth(), 1).getTime(), 0)
    if (missed(thisDay, at)) {
      if (left > CENT && scheduled(thisDay)) found.push({ at: thisDay, what: 'payment' })
    } else {
      // Before this month's day: the previous month's payment, whatever is already paid for this one.
      const prevDay = paymentDate(
        payDay,
        new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(),
        0
      )
      const prevMonth = monthOf(prevDay)
      const paidInStart = d.startPaid && monthOf(d.startAt) === prevMonth
      if (scheduled(prevDay) && !paidInStart && !repaid.has(prevMonth))
        found.push({ at: prevDay, what: 'payment' })
    }
  }
  return found.reduce<DebtOverdue | null>((a, b) => (!a || b.at < a.at ? b : a), null)
}
