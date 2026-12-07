import { dueLeft, type Debt } from '@shared/domain/debts'
import { fmtDay, fmtMoneyCompact } from '@/lib/format/format'

/** «платіж 25 листопада не внесено» / «повернути до 1 грудня» — the missed term; «Прострочено» is the badge beside it. */
export function overdueLine(d: Debt): string | null {
  if (!d.overdue) return null
  return d.overdue.what === 'payment'
    ? `платіж ${fmtDay(d.overdue.at)} не внесено`
    : `повернути до ${fmtDay(d.overdue.at)}`
}

/** One line under a debt's name: a missed term first, then the next payment and its size, or the due date. */
export function nextLine(d: Debt): string | null {
  if (d.status !== 'open') return d.closedAt ? `закрито ${fmtDay(d.closedAt)}` : null
  const missed = overdueLine(d)
  if (missed) return missed
  if (!d.nextDueAt) return null
  const left = dueLeft(d)
  if (d.required !== null && left === 0)
    return `цього місяця сплачено · наступний ${fmtDay(d.nextDueAt)}`
  if (d.required !== null)
    return `≈ ${fmtMoneyCompact(left ?? 0, d.currency)} до ${fmtDay(d.nextDueAt)}`
  return `повернути до ${fmtDay(d.nextDueAt)}`
}
