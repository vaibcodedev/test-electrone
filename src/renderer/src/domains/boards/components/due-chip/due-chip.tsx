import type { ReactElement } from 'react'
import { format } from 'date-fns'
import { CalendarClock, CircleAlert } from 'lucide-react'
import { fmtDay } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { hasTime, isOverdue } from '../../model/due'

/** A card's deadline: red with an icon and words once overdue, green once the card is done. */
export function DueChip({
  dueAt,
  done,
  className
}: {
  dueAt: number
  done: boolean
  className?: string
}): ReactElement {
  const late = isOverdue(dueAt, done)
  const when = hasTime(dueAt) ? `${fmtDay(dueAt)} о ${format(dueAt, 'HH:mm')}` : fmtDay(dueAt)
  // Overdue is said in words and by the icon too, not by the red colour alone (WCAG 1.4.1). The words go
  // in as sr-only text: aria-label on a plain span is not announced.
  return (
    <Badge
      variant={late ? 'destructive' : done ? 'success' : 'outline'}
      title={late ? `Прострочено: ${when}` : undefined}
      className={cn('h-5 px-2 text-meta', !late && !done && 'text-muted-foreground', className)}
    >
      {late ? <CircleAlert aria-hidden /> : <CalendarClock aria-hidden />}
      {late && <span className="sr-only">Прострочено: </span>}
      {when}
    </Badge>
  )
}
