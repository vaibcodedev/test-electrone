import { dueLeft, type Debt } from '@shared/domain/debts'
import { fmtDay, fmtMoneyCompact } from '@/lib/format/format'

/** One line under a debt's name: the next payment and its size, or the due date. */
export function nextLine(d: Debt): string | null {
  if (d.status !== 'open') return d.closedAt ? `закрито ${fmtDay(d.closedAt)}` : null
  if (!d.nextDueAt) return null
  const left = dueLeft(d)
  if (d.required !== null && left === 0)
    return `цього місяця сплачено · наступний ${fmtDay(d.nextDueAt)}`
  if (d.required !== null)
    return `≈ ${fmtMoneyCompact(left ?? 0, d.currency)} до ${fmtDay(d.nextDueAt)}`
  return `повернути до ${fmtDay(d.nextDueAt)}`
}
