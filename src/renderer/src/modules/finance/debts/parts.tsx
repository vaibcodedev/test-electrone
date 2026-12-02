import type { ReactElement } from 'react'
import type { Debt } from '@shared/domain/debts'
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
