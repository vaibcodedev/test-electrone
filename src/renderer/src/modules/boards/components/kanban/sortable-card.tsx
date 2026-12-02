import type { ReactElement } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { BoardColumn, Card } from '@shared/domain/boards'
import { SORTABLE_TRANSITION } from '@/lib/motion/motion'
import { RecordMenu, RecordMenuButton } from '@/features/record-menu/record-menu'
import { cardMenu } from '../../model/card-menu'
import { CardTile } from '../card-tile'

/** A kanban card that drags (Space picks it up) and opens with Enter or a click. */
export function SortableCard({
  card,
  done,
  onOpen,
  columns
}: {
  card: Card
  done: boolean
  onOpen: () => void
  columns: BoardColumn[]
}): ReactElement {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    transition: SORTABLE_TRANSITION
  })
  // Right click and «⋯»: the quick way to move, prioritise or trash without opening the card. The sortable node is
  // the area, so «⋯» moves with the card; dnd-kit listens on the card only, so a press on «⋯» never drags.
  return (
    <RecordMenu
      def={cardMenu}
      record={card}
      ctx={{ onOpen, columns }}
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <CardTile
        card={card}
        done={done}
        dragging={isDragging}
        onClick={onOpen}
        className="pr-10"
        {...attributes}
        {...listeners}
        // After the spread: dnd-kit's own onKeyDown would replace this one. Enter opens, Space picks up.
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onOpen()
            return
          }
          listeners?.onKeyDown?.(e)
        }}
      />
      {!isDragging && <RecordMenuButton className="absolute top-2.5 right-2.5" />}
    </RecordMenu>
  )
}
