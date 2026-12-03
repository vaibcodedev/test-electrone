import type { ReactElement } from 'react'
import { LIBRARY_STATUS_LABEL, type LibraryStatus } from '@shared/domain/libraries'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { STATUS_BADGE } from '../../model/constants'

/** No status colours on ink: the active card gets the tag-like tint (docs/design-system.md → Бейджи). */
export function StatusBadge({
  status,
  onInk
}: {
  status: LibraryStatus
  onInk?: boolean
}): ReactElement {
  return (
    <Badge
      variant={onInk ? 'soft' : STATUS_BADGE[status]}
      className={cn(
        'h-5 shrink-0',
        status === 'dropped' && !onInk && 'text-muted-foreground',
        onInk && 'bg-ink-foreground/12 text-ink-foreground'
      )}
    >
      {LIBRARY_STATUS_LABEL[status]}
    </Badge>
  )
}
