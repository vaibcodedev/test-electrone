import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { clickableProps } from '@/lib/platform/clickable'
import { cn } from '@/lib/utils'
import { useUi } from '@/stores/ui-store'
import { ENTITY_ICON } from '@/app/navigation'
import { QUICK_COLS, QUICK_FILL, type QuickTile } from '../../model/quick-tiles'
import { Card } from '@/components/ui/card'

/**
 * Quick-add tiles (the dashboard passes those whose section is in the menu): each opens quick add with its
 * target preselected. The columns follow the strip's own width (QUICK_COLS): one, two, or all in one row.
 */
export function QuickTiles({
  tiles,
  className
}: {
  tiles: QuickTile[]
  className?: string
}): ReactElement {
  const setQuickAddOpen = useUi((s) => s.setQuickAddOpen)
  const cols = QUICK_COLS[tiles.length] ?? QUICK_COLS[4]
  return (
    // The container wraps the grid: a grid can't query its own width.
    <div className={cn('@container/quick', className)}>
      <div className={cn('grid h-full auto-rows-fr gap-3', cols)}>
        {tiles.map((q, i) => {
          const Icon = ENTITY_ICON[q.type]
          const fill = tiles.length % 2 === 1 && i === tiles.length - 1
          return (
            // An action, not a destination: one line — icon, verb, «+» — so the tile is as low as its content
            // needs; the row's height still comes from the neighbours (auto-rows-fr + h-full).
            <Card
              key={q.target}
              {...clickableProps(() => setQuickAddOpen(true, q.target))}
              className={cn(
                'tile group/quick h-full min-h-14 flex-row items-center gap-3 rounded-2xl px-3 py-2',
                fill && QUICK_FILL
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-foreground/[0.07] transition-colors duration-150 group-hover/quick:bg-lime group-hover/quick:text-lime-foreground">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-body font-medium">{q.label}</span>
              <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Card>
          )
        })}
      </div>
    </div>
  )
}
