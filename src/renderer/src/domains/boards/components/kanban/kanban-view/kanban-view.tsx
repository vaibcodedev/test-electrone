import { type ReactElement, useMemo, useState } from 'react'
import { usePageFill } from '@/components/layouts/page'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import type { BoardDetails } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { dropAnimation } from '@/lib/motion/motion'
import { SortableRecordCardOverlay } from '@/components/common/record/record-card'
import { buildLayout, type Layout } from '../../../model/layout'
import { useRepeatToast } from '../../../hooks/use-repeat-toast'
import { useKanbanActions } from '../../../hooks/use-kanban-actions'
import { CardTile } from '../../card-tile'
import { AddColumn } from '../add-column'
import { KanbanColumn } from '../kanban-column'

/**
 * Drag & drop kanban. Local layout is the source of truth during a drag (optimistic),
 * the server is told the final column + index on drop, then caches refresh.
 */
export function KanbanView({
  details,
  onOpenCard
}: {
  details: BoardDetails
  onOpenCard: (id: string) => void
}): ReactElement {
  const [layout, setLayout] = useState<Layout>(() => buildLayout(details))
  // A page too short for its header and the board scrolls as one; the board then fills the visible height and keeps
  // its own columns' scroll (a banner above left it 40px).
  const { ref: fillRef, style: fillStyle } = usePageFill('bounded')
  const [activeId, setActiveId] = useState<string | null>(null)
  // Column whose «Додати картку» field is open; N opens the first one (the board has no lime header button).
  const [quickAdd, setQuickAdd] = useState<string | null>(null)
  useHotkey('n', () => setQuickAdd(details.columns[0]?.id ?? null))
  const notifyRepeat = useRepeatToast()
  // Into «Готово» a repeating card gets its next one: the toast names its date and opens it.
  const move = useApiMutation('cards', 'move', {
    onSuccess: notifyRepeat,
    onError: () => setLayout(buildLayout(details))
  })
  const actions = useKanbanActions(details.board.id)

  // Fresh server data replaces the local layout, but never mid-drag, and not on the drop itself: the old data
  // would snap the card back until the move's refetch lands. Synced during render (no effect, no extra paint).
  const [synced, setSynced] = useState(details)
  if (details !== synced && !activeId) {
    setSynced(details)
    setLayout(buildLayout(details))
  }

  const cardsById = useMemo(() => new Map(details.cards.map((c) => [c.id, c])), [details.cards])
  const doneColumns = useMemo(
    () => new Set(details.columns.filter((c) => c.isDone).map((c) => c.id)),
    [details.columns]
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Space picks a card up; Enter is left to open it.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] }
    })
  )

  const containerOf = (id: string, l: Layout = layout): string | undefined =>
    id in l ? id : Object.keys(l).find((col) => l[col].includes(id))

  const onDragStart = (e: DragStartEvent): void => setActiveId(String(e.active.id))

  // Moving between columns happens live while hovering so the target column opens a gap.
  const onDragOver = ({ active, over }: DragOverEvent): void => {
    if (!over) return
    const activeIdStr = String(active.id)
    const overId = String(over.id)
    setLayout((l) => {
      const from = containerOf(activeIdStr, l)
      const to = containerOf(overId, l)
      if (!from || !to || from === to) return l
      const fromItems = l[from].filter((id) => id !== activeIdStr)
      const toItems = [...l[to]]
      const overIndex = toItems.indexOf(overId)
      const insertAt = overIndex >= 0 ? overIndex : toItems.length
      toItems.splice(insertAt, 0, activeIdStr)
      return { ...l, [from]: fromItems, [to]: toItems }
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    const cardId = String(active.id)
    setActiveId(null)
    if (!over) {
      setLayout(buildLayout(details))
      return
    }
    const column = containerOf(cardId)
    if (!column) return
    let items = layout[column]
    const overId = String(over.id)
    const oldIndex = items.indexOf(cardId)
    const newIndex = items.indexOf(overId)
    if (newIndex >= 0 && oldIndex !== newIndex) {
      items = arrayMove(items, oldIndex, newIndex)
      setLayout((l) => ({ ...l, [column]: items }))
    }
    const original = cardsById.get(cardId)
    const index = items.indexOf(cardId)
    const originalIndex = original ? buildLayout(details)[original.columnId]?.indexOf(cardId) : -1
    if (original && original.columnId === column && originalIndex === index) return
    move.mutate({ cardId, columnId: column, index })
  }

  const active = activeId ? cardsById.get(activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null)
        setLayout(buildLayout(details))
      }}
    >
      <div
        ref={fillRef}
        style={fillStyle}
        className="flex h-full min-h-0 items-start gap-3 overflow-x-auto px-8 pb-6"
      >
        {details.columns.map((col) => (
          <KanbanColumn
            key={col.id}
            column={col}
            columns={details.columns}
            cardIds={layout[col.id] ?? []}
            cardsById={cardsById}
            onOpen={onOpenCard}
            adding={quickAdd === col.id}
            onAddingChange={(open) => setQuickAdd(open ? col.id : null)}
            actions={actions}
          />
        ))}
        <AddColumn onAdd={actions.addColumn} pending={actions.addingColumn} />
      </div>
      <DragOverlay dropAnimation={dropAnimation()}>
        {active ? (
          <SortableRecordCardOverlay>
            <CardTile card={active} done={doneColumns.has(containerOf(active.id) ?? '')} />
          </SortableRecordCardOverlay>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
