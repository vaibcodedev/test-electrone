import { forwardRef, type HTMLAttributes } from 'react'
import { ListChecks } from 'lucide-react'
import type { Card } from '@shared/domain/boards'
import { mdPreview } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card as UiCard } from '@/components/ui/card'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { PRIORITY_LABEL } from '../model/labels'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { DueChip } from './due-chip'
import { RepeatChip } from './repeat-chip'

/** Compact kanban card. Presentational: drag props are passed in by the sortable wrapper. */
export const CardTile = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & {
    card: Card
    done: boolean
    dragging?: boolean
    overlay?: boolean
  }
>(function CardTile({ card, done, dragging, overlay, className, ...rest }, ref) {
  return (
    <UiCard
      ref={ref}
      {...rest}
      className={cn(
        'cursor-grab gap-0 rounded-2xl bg-card p-3 text-left shadow-[0_1px_0_rgb(0_0_0/0.04)] ring-1 ring-border transition-shadow select-none hover:ring-foreground/15 focus-visible:outline-offset-0 active:cursor-grabbing',
        dragging && 'opacity-35',
        overlay && 'rotate-[1.5deg] shadow-xl ring-foreground/20',
        className
      )}
    >
      <div className="flex items-start gap-2">
        {card.priority !== 'none' && (
          <span
            title={PRIORITY_LABEL[card.priority]}
            className={cn('mt-1.25 size-2 shrink-0 rounded-full', PRIORITY_DOT[card.priority])}
          />
        )}
        <span
          className={cn(
            'line-clamp-4 min-w-0 flex-1 text-body leading-snug wrap-anywhere',
            done && 'text-muted-foreground line-through'
          )}
        >
          {card.title}
        </span>
        <FavoriteMark entity={{ type: 'card', id: card.id }} className="mt-0.5" />
      </div>
      {card.description.trim() && (
        <p className={cn('mt-1 line-clamp-2 text-caption text-muted-foreground')}>
          {mdPreview(card.description)}
        </p>
      )}
      {card.tags.length > 0 && <TagList tags={card.tags} max={3} className="mt-2" />}
      {(card.dueAt || card.checklistTotal > 0 || card.repeat) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {card.dueAt && <DueChip dueAt={card.dueAt} done={done} />}
          {card.repeat && <RepeatChip rule={card.repeat} />}
          {card.checklistTotal > 0 && (
            <Badge
              variant={card.checklistDone === card.checklistTotal ? 'success' : 'soft'}
              className={cn(
                'h-5 px-2 text-meta',
                card.checklistDone !== card.checklistTotal && 'text-muted-foreground'
              )}
            >
              <ListChecks />
              {card.checklistDone}/{card.checklistTotal}
            </Badge>
          )}
        </div>
      )}
    </UiCard>
  )
})
