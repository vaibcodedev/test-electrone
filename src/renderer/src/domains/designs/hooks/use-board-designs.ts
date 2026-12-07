import { useMemo, useRef, useState, type ComponentProps, type RefObject } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { toast } from 'sonner'
import type { Design, MoodboardDetails } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { SORTABLE_GRID } from '@/lib/motion/motion'

type DndProps = Pick<
  ComponentProps<typeof DndContext>,
  'sensors' | 'collisionDetection' | 'modifiers' | 'onDragStart' | 'onDragEnd' | 'onDragCancel'
>

/**
 * The designs of a moodboard in their order: a local order for instant feedback while dragging (follows the
 * server otherwise), the drag-and-drop wiring, and «Прибрати з добірки» with «Скасувати» back to the same place.
 */
export function useBoardDesigns(
  board: Pick<MoodboardDetails, 'id' | 'designs'>,
  addDesigns: (designIds: string[]) => Promise<unknown>
): {
  order: string[]
  byId: Map<string, Design>
  dndProps: DndProps
  /** A drag ends with a click on the same tile: it must not open the design it just moved. */
  dragged: RefObject<boolean>
  removeFromBoard: (id: string) => void
} {
  const removeDesign = useApiMutation('moodboards', 'removeDesign')
  const reorder = useApiMutation('moodboards', 'reorder')
  const dragged = useRef(false)

  // Local order for instant feedback while dragging; follows server data otherwise (synced during render).
  const [order, setOrder] = useState(board.designs.map((d) => d.id))
  const [synced, setSynced] = useState(board.designs)
  if (synced !== board.designs) {
    setSynced(board.designs)
    setOrder(board.designs.map((d) => d.id))
  }
  const byId = useMemo(() => new Map(board.designs.map((d) => [d.id, d])), [board.designs])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return
    const next = arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id)))
    setOrder(next)
    // The server refused: put the tiles back where they really are.
    reorder.mutate(
      { moodboardId: board.id, designIds: next },
      { onError: () => setOrder(board.designs.map((d) => d.id)) }
    )
  }

  /** The ✕ sits next to «Відкрити» and works while reading: the toast can undo it, back to the same place. */
  const removeFromBoard = (id: string): void => {
    const before = order
    removeDesign.mutate(
      { moodboardId: board.id, designId: id },
      {
        onSuccess: () =>
          toast.success('Дизайн прибрано з добірки', {
            action: {
              label: 'Скасувати',
              onClick: () =>
                void addDesigns([id])
                  .then(() => reorder.mutate({ moodboardId: board.id, designIds: before }))
                  .catch((e) => toast.error((e as Error).message))
            }
          })
      }
    )
  }

  return {
    order,
    byId,
    dndProps: {
      sensors,
      collisionDetection: closestCenter,
      modifiers: SORTABLE_GRID,
      onDragStart: () => {
        dragged.current = true
      },
      onDragEnd: (e) => {
        onDragEnd(e)
        setTimeout(() => {
          dragged.current = false
        })
      },
      onDragCancel: () => {
        dragged.current = false
      }
    },
    dragged,
    removeFromBoard
  }
}
