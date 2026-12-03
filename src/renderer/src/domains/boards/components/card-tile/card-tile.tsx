import type { ReactElement } from 'react'
import { ListChecks } from 'lucide-react'
import type { Card } from '@shared/domain/boards'
import { mdPreview } from '@/lib/format/format'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { TagList } from '@/components/common/record/tags'
import { RecordCard } from '@/components/common/record/record-card'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { PRIORITY_LABEL } from '../../model/labels'
import { DueChip } from '../due-chip'
import { RepeatChip } from '../repeat-chip'

/**
 * A kanban card (RecordCard, compact, on its column's surface). Dragging is `SortableRecordCard` around it; the
 * copy under the pointer comes without `onOpen` and `menu` — a picture, nothing to press.
 */
export function CardTile({
  card,
  done,
  onOpen,
  menu
}: {
  card: Card
  done: boolean
  onOpen?: () => void
  menu?: RecordMenuBinding
}): ReactElement {
  const checklistDone = card.checklistDone === card.checklistTotal
  const priority = card.priority === 'none' ? null : PRIORITY_LABEL[card.priority]
  return (
    <RecordCard density="compact" accent="nested" menu={menu}>
      <RecordCard.Title
        onOpen={onOpen}
        entity={{ type: 'card', id: card.id }}
        className={cn('text-body', done && 'text-muted-foreground line-through')}
      >
        {priority && (
          <span
            aria-hidden
            title={priority}
            className={cn(
              'mr-1.5 mb-px inline-block size-2 rounded-full align-middle',
              PRIORITY_DOT[card.priority]
            )}
          />
        )}
        {card.title}
        {/* Said in words too (WCAG 1.4.1), after the name: the link's name starts with what it shows. */}
        {priority && <span className="sr-only">, пріоритет: {priority.toLowerCase()}</span>}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      <RecordCard.Description>{mdPreview(card.description)}</RecordCard.Description>
      <RecordCard.Badges max={4}>
        {card.dueAt && <DueChip dueAt={card.dueAt} done={done} />}
        {card.repeat && <RepeatChip rule={card.repeat} />}
        {card.checklistTotal > 0 && (
          <Badge
            variant={checklistDone ? 'success' : 'soft'}
            className={cn('h-5 px-2', !checklistDone && 'text-muted-foreground')}
          >
            <ListChecks aria-hidden />
            <span className="sr-only">Підзавдання: </span>
            {card.checklistDone}/{card.checklistTotal}
          </Badge>
        )}
        {card.tags.length > 0 && <TagList tags={card.tags} max={3} />}
      </RecordCard.Badges>
    </RecordCard>
  )
}
