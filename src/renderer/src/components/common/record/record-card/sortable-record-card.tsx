import type { ReactElement, ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SORTABLE_TRANSITION } from '@/lib/motion/motion'
import { CardDragContext } from './record-card-context'

/**
 * A RecordCard in a dnd-kit list (SortableContext around, DragOverlay with `SortableRecordCardOverlay`). The wrapper
 * moves; the card's title control is the handle (useCardLink): a press anywhere on the card drags past the
 * sensor's distance, Enter opens, Space picks up. The card left in place fades (`data-dragging`).
 */
export function SortableRecordCard({
  id,
  disabled,
  children
}: {
  id: string
  disabled?: boolean
  children: ReactNode
}): ReactElement {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
    transition: SORTABLE_TRANSITION
  })
  // role and tabIndex stay off: the handle is already a link or a button with its own name.
  const handle = {
    'aria-roledescription': attributes['aria-roledescription'],
    'aria-describedby': attributes['aria-describedby'],
    ...listeners
  }
  return (
    <div
      ref={setNodeRef}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="h-full"
    >
      <CardDragContext.Provider value={handle}>{children}</CardDragContext.Provider>
    </div>
  )
}

/** The copy under the pointer inside dnd-kit's `DragOverlay`: the card lifts (shadow, focus-coloured ring). */
export function SortableRecordCardOverlay({ children }: { children: ReactNode }): ReactElement {
  return (
    <div data-drag-overlay="" className="h-full">
      {children}
    </div>
  )
}
