import type { CSSProperties, PointerEvent, ReactElement, ReactNode } from 'react'
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import { CardDragContext, type CardDragHandle } from './record-card-context'

/** A press on one of these inside the card is its own (⋯, «Запланувати»), never the start of a drag. */
const OWN_PRESS = 'button, a[href], input, textarea, select, label, [role="menuitem"]'

export interface DragBinding {
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  setNodeRef: (node: HTMLElement | null) => void
  isDragging: boolean
}

/**
 * The moving wrapper of a dragged card. The pointer starts a drag anywhere on the card (values lifted above the
 * stretched link for their tooltip included) except its own controls and anything from a portal (the record
 * menu is a React child of the card); the sensor's distance keeps a click a click. The keyboard goes through the
 * title control (CardDragContext → useCardLink): Enter opens, Space picks up — one tab stop, no button around a
 * link. While dragging the placeholder fades (`data-dragging` in the root), hides its «⋯», and a click that the
 * title would get from Enter mid-drag is swallowed.
 */
export function DragShell({
  binding: { attributes, listeners, setNodeRef, isDragging },
  style,
  children
}: {
  binding: DragBinding
  style?: CSSProperties
  children: ReactNode
}): ReactElement {
  const { onPointerDown, ...keys } = listeners ?? {}
  // role, tabIndex and aria-pressed stay off: the handle is already a link or a button with its own name.
  const handle: CardDragHandle | null = listeners
    ? {
        'aria-roledescription': attributes['aria-roledescription'],
        'aria-describedby': attributes['aria-describedby'],
        ...keys
      }
    : null
  return (
    <div
      ref={setNodeRef}
      data-dragging={isDragging || undefined}
      style={style}
      className={cn(
        'min-w-0 shrink-0 select-none',
        isDragging && '[&_[data-record-menu-button]]:invisible'
      )}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        const target = e.target
        if (!onPointerDown || !(target instanceof Element) || !e.currentTarget.contains(target))
          return
        if (target.closest(OWN_PRESS) && !target.closest('[data-card-link]')) return
        onPointerDown(e)
      }}
      onClickCapture={(e) => {
        if (!isDragging) return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <CardDragContext.Provider value={handle}>{children}</CardDragContext.Provider>
    </div>
  )
}
