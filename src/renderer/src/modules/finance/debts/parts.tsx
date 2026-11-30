import type { ReactElement } from 'react'
import type { Debt } from '@shared/domain/debts'
import { fmtDay, fmtMoneyCompact } from '@/lib/format'
import { Badge } from '@/components/ui/badge'

/** «Закрито» / «Переплата»; an open debt has no badge (most of them are). */
export function StatusBadge({
  debt,
  active
}: {
  debt: Debt
  active?: boolean
}): ReactElement | null {
  if (debt.status === 'open') return null
  const ink = active ? 'bg-ink-foreground/12 text-ink-foreground' : undefined
  return debt.status === 'closed' ? (
    <Badge variant={active ? 'soft' : 'success'} className={ink}>
      Закрито
    </Badge>
  ) : (
    <Badge variant={active ? 'soft' : 'warn'} className={ink}>
      Переплата
    </Badge>
  )
}

/** One line under a debt's name: the next payment and its size, or the due date. */
export function nextLine(d: Debt): string | null {
  if (d.status !== 'open') return d.closedAt ? `закрито ${fmtDay(d.closedAt)}` : null
  if (!d.nextDueAt) return null
  const left = d.required !== null ? Math.max(0, d.required - d.paidThisMonth) : null
  if (d.required !== null && left === 0)
    return `цього місяця сплачено · наступний ${fmtDay(d.nextDueAt)}`
  if (d.required !== null)
    return `≈ ${fmtMoneyCompact(left ?? 0, d.currency)} до ${fmtDay(d.nextDueAt)}`
  return `повернути до ${fmtDay(d.nextDueAt)}`
}
