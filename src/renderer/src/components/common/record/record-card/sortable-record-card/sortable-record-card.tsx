import type { ReactElement, ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SORTABLE_TRANSITION } from '@/lib/motion/motion'
import { DragShell } from '../drag-shell'

/**
 * A RecordCard in a dnd-kit sortable list (SortableContext around, DragOverlay with `SortableRecordCardOverlay`):
 * neighbours make room, the order is the list's. See DragShell for the handle.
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
  const { transform, transition, ...binding } = useSortable({
    id,
    disabled,
    transition: SORTABLE_TRANSITION
  })
  return (
    <DragShell
      binding={binding}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {children}
    </DragShell>
  )
}

/** The copy under the pointer inside dnd-kit's `DragOverlay`: the card lifts (shadow, focus-coloured ring). */
export function SortableRecordCardOverlay({ children }: { children: ReactNode }): ReactElement {
  return (
    <div data-drag-overlay="" className="h-full cursor-grabbing">
      {children}
    </div>
  )
}
