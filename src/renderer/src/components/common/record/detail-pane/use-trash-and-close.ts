import { useEffect, useRef } from 'react'
import type { EntityRef } from '@shared/domain/common'
import { useUi } from '@/stores/ui-store'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { focusAfterTrash } from './focus-after-trash'
import { useOpenParam } from '../use-open-param'

/**
 * «У кошик» of a DetailPane: the pane and the list row fade out first, then the record is removed and the pane closes —
 * unless another record was opened meanwhile (a click, Ctrl+K): that one stays open and keeps its focus. Undefined
 * without `onDelete`.
 */
export function useTrashAndClose(
  entity: EntityRef,
  onDelete: (() => void) | undefined,
  onClose: () => void
): (() => void) | undefined {
  const setLeaving = useUi((s) => s.setLeaving)
  // Set when «У кошик» closes the pane: its unmount hands focus to the next row instead of dropping it on <body>.
  const refocus = useRef<(() => void) | null>(null)
  // The trash closes the pane 0.2 s later: only if this record is still the open one (?open= unchanged).
  const [open] = useOpenParam()
  const stillOpen = useStillCurrent(`${entity.type}:${entity.id}?${open ?? ''}`)
  useEffect(
    () => () => {
      const after = refocus.current
      if (after) requestAnimationFrame(after)
    },
    [entity.type, entity.id]
  )
  if (!onDelete) return undefined
  return (): void => {
    const after = focusAfterTrash()
    setLeaving(entity.id, true)
    setTimeout(() => {
      const close = stillOpen()
      onDelete()
      if (close) {
        refocus.current = after
        onClose()
      }
      setTimeout(() => setLeaving(entity.id, false), 400)
    }, 200)
  }
}
