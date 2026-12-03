import type { ReactElement } from 'react'
import { Repeat } from 'lucide-react'
import type { CardRepeat } from '@shared/domain/boards'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { repeatShort, repeatText } from '../../model/repeat'

/** A repeating card's mark: the next card comes when this one reaches «Готово». */
export function RepeatChip({
  rule,
  className
}: {
  rule: CardRepeat
  className?: string
}): ReactElement {
  return (
    <Badge
      variant="outline"
      title={`Повторюється: ${repeatText(rule).toLowerCase()}`}
      className={cn('h-5 px-2 text-meta text-muted-foreground', className)}
    >
      <Repeat aria-hidden />
      <span className="sr-only">Повторюється: </span>
      {repeatShort(rule)}
    </Badge>
  )
}
