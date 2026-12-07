import type { ReactElement } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowUpRight, X } from 'lucide-react'
import type { Design } from '@shared/domain/designs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { DesignMedia } from '../../design-media'
import { designTitle } from '../../../model/labels'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { useFavorites } from '@/hooks/record/use-favorites'
import { SORTABLE_TRANSITION } from '@/lib/motion/motion'
import { RecordMenu } from '@/components/common/record-menu'
import { designMenu } from '../../../model/menu'

export function SortableDesign({
  design,
  board,
  onRemove,
  onOpen
}: {
  design: Design
  board: { id: string; title: string }
  onRemove: () => void
  /** A plain click opens the design; a drag (6px and more) reorders and opens nothing. */
  onOpen: () => void
}): ReactElement {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: design.id,
    transition: SORTABLE_TRANSITION
  })
  const title = designTitle(design)
  const fav = useFavorites()
  return (
    // Right click (and Shift+F10): the design's menu. No «⋯» here: the tile's own hover bar already has its buttons.
    <RecordMenu
      asChild
      def={designMenu}
      record={design}
      ctx={{ onOpen, moodboard: { ...board, remove: onRemove } }}
    >
      <Card
        ref={setNodeRef}
        // A name of its own: in a view transition (the links list unfolding beside the grid) the tile glides to its
        // new cell instead of cross-fading in place.
        style={{
          transform: CSS.Translate.toString(transform),
          transition,
          viewTransitionName: `mb-${design.id}`
        }}
        className={cn(
          // The surface frame of the gallery tiles: a dark screenshot doesn't melt into the page.
          'group relative aspect-4/3 cursor-pointer gap-0 overflow-hidden rounded-2xl bg-surface p-1.5 active:cursor-grabbing',
          isDragging && 'z-10 opacity-80 shadow-2xl ring-2 ring-ring'
        )}
        {...attributes}
        {...listeners}
        onClick={onOpen}
      >
        <DesignMedia
          path={design.imagePath}
          alt={title}
          className="size-full rounded-xl object-cover"
        />
        {/* ★ only marks here: the order of a moodboard is yours. */}
        {fav.has({ type: 'design', id: design.id }) && (
          <Badge variant="soft" className="absolute top-3 left-3 bg-card p-1 shadow-sm">
            <FavoriteMark entity={{ type: 'design', id: design.id }} />
          </Badge>
        )}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          {/* A long title ends with «…» and never pushes the buttons off the tile. */}
          <Badge variant="ink" truncate>
            {title}
          </Badge>
          <span className="flex shrink-0 gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="soft"
                  size="icon-xs"
                  aria-label="Відкрити"
                  className="bg-card hover:bg-card"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpen()
                  }}
                >
                  <ArrowUpRight />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Відкрити</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="soft"
                  size="icon-xs"
                  aria-label="Прибрати з добірки"
                  className="bg-card hover:bg-card hover:text-destructive"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove()
                  }}
                >
                  <X />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Прибрати з добірки</TooltipContent>
            </Tooltip>
          </span>
        </div>
      </Card>
    </RecordMenu>
  )
}
