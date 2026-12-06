import type { ReactElement, ReactNode } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { DragShell } from '../drag-shell'

/**
 * A RecordCard dropped onto columns that decide its value (a status pipeline: no order inside a column). The card
 * stays in place while the DragOverlay copy follows the pointer.
 */
export function DraggableRecordCard({
  id,
  disabled,
  children
}: {
  id: string
  disabled?: boolean
  children: ReactNode
}): ReactElement {
  const binding = useDraggable({ id, disabled })
  return <DragShell binding={binding}>{children}</DragShell>
}
