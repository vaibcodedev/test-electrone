import { type ReactElement, useState } from 'react'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { wipExceeded, type BoardColumn, type Card } from '@shared/domain/boards'
import { DropZone } from '@/components/common/data/drop-zone'
import { SortableRecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { Button } from '@/components/ui/button'
import { Card as UiCard } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { cardMenu } from '../../../model/card-menu'
import { COLUMN_PAGE } from '../../../model/constants'
import type { KanbanActions } from '../../../model/actions'
import { CardTile } from '../../card-tile'
import { ColumnHeader } from '../column-header'
import { QuickAddCard } from '../quick-add-card'

/** A kanban column: header, its cards (a drop zone) and «Додати картку». */
export function KanbanColumn({
  column,
  columns,
  cardIds,
  cardsById,
  onOpen,
  adding,
  onAddingChange,
  actions
}: {
  column: BoardColumn
  columns: BoardColumn[]
  cardIds: string[]
  cardsById: Map<string, Card>
  onOpen: (id: string) => void
  adding: boolean
  onAddingChange: (open: boolean) => void
  /** The column's header and quick card requests (useKanbanActions of the kanban). */
  actions: KanbanActions
}): ReactElement {
  // Big columns render in pages of 30 (the column scrolls on its own); «Ще N» shows the next page.
  const [limit, setLimit] = useState(COLUMN_PAGE)
  const shownIds = cardIds.length > limit ? cardIds.slice(0, limit) : cardIds
  const hidden = cardIds.length - shownIds.length
  // Over the WIP limit the column is outlined (inside: the board's scroll would clip an outer ring); a drop is
  // never blocked. The counter in the header says why.
  const over = wipExceeded(column, cardIds.length)
  return (
    // A named group: a screen reader says which column a card is in ('Беклог, група').
    <UiCard
      role="group"
      aria-label={column.title}
      data-column={column.title}
      data-wip-over={over || undefined}
      className={cn(
        'max-h-full w-[288px] shrink-0 gap-0 rounded-3xl p-2 transition-shadow',
        over && 'inset-ring-2 inset-ring-warn-fill'
      )}
    >
      <ColumnHeader
        column={column}
        count={cardIds.length}
        columns={columns}
        actions={actions}
        onOpenCard={onOpen}
      />
      {/* An empty column with the add form open: no blank drop area above the form, it sits under the header.
          No reserved scrollbar lane (scrollbar-gutter-auto): with the global stable lane the cards stood 10px
          from the column's left edge and 18px from its right; only a column long enough to scroll gives it up. */}
      <DropZone
        id={column.id}
        className={cn(
          'overflow-y-auto px-0.5 scrollbar-gutter-auto',
          cardIds.length || !adding ? 'min-h-12 py-1' : 'min-h-1 py-0'
        )}
      >
        <SortableContext items={shownIds} strategy={verticalListSortingStrategy}>
          {shownIds.map((id) => {
            const card = cardsById.get(id)
            if (!card) return null
            const open = (): void => onOpen(id)
            // Right click and «⋯»: move, prioritise or trash without opening the card.
            return (
              <SortableRecordCard key={id} id={id}>
                <CardTile
                  card={card}
                  done={column.isDone}
                  onOpen={open}
                  menu={bindMenu(cardMenu, card, { onOpen: open, columns })}
                />
              </SortableRecordCard>
            )
          })}
        </SortableContext>
        {hidden > 0 && (
          <Button
            variant="subtle"
            size="sm"
            className="mx-auto my-1"
            onClick={() => setLimit((l) => l + COLUMN_PAGE)}
          >
            Ще {Math.min(hidden, COLUMN_PAGE)} з {hidden}
          </Button>
        )}
      </DropZone>
      {/* px-0.5 as on the cards' drop zone: the add form lines up with the cards above it, and the «Додати
          картку» button (rounded-xl) is 10px from the column's 28px corner — concentric. */}
      <div className="px-0.5 pt-1">
        <QuickAddCard
          columnId={column.id}
          open={adding}
          onOpenChange={onAddingChange}
          onCreate={(title, onCreated) => actions.createCard(column.id, title, onCreated)}
          pending={actions.creatingIn === column.id}
          onOpenCard={onOpen}
        />
      </div>
    </UiCard>
  )
}
