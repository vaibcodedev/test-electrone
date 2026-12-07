import type { ReactElement } from 'react'
import type { Debt } from '@shared/domain/debts'
import { Badge } from '@/components/ui/badge'

/**
 * «Закрито» / «Переплата» / «Прострочено» (a missed payment day or «повернути до»); an open debt on time has no badge
 * (most of them are). On the ink of a selected row every badge is the same calm chip: the word says it.
 */
export function StatusBadge({
  debt,
  active
}: {
  debt: Debt
  active?: boolean
}): ReactElement | null {
  const ink = active ? 'bg-ink-foreground/12 text-ink-foreground' : undefined
  if (debt.status === 'open')
    return debt.overdue ? (
      <Badge variant={active ? 'soft' : 'destructive'} className={ink}>
        Прострочено
      </Badge>
    ) : null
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
