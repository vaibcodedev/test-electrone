import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { clickableProps } from '@/lib/platform/clickable'
import { cn } from '@/lib/utils'
import { useUi } from '@/stores/ui-store'
import { ENTITY_ICON } from '@/app/navigation'
import { QUICK_ROW_COLS, type QuickTile } from '../../model/quick-tiles'
import { Card } from '@/components/ui/card'

/**
 * Quick-add tiles (the dashboard passes those whose section is in the menu): each opens quick add with its
 * target preselected. Two per row; `wide` (the strip has the whole row) puts them in one row. An odd last
 * tile of a two-column grid takes both columns, so no hole is left.
 */
export function QuickTiles({
  tiles,
  wide,
  className
}: {
  tiles: QuickTile[]
  wide?: boolean
  className?: string
}): ReactElement {
  const setQuickAddOpen = useUi((s) => s.setQuickAddOpen)
  const cols = wide ? (QUICK_ROW_COLS[tiles.length] ?? 'grid-cols-4') : 'grid-cols-2'
  return (
    <div className={cn('grid auto-rows-fr gap-3', cols, className)}>
      {tiles.map((q, i) => {
        const Icon = ENTITY_ICON[q.type]
        const fill = !wide && tiles.length % 2 === 1 && i === tiles.length - 1
        return (
          // An action, not a destination: one line — icon, verb, «+» — so the tile is as low as its content
          // needs; the row's height still comes from the neighbours (auto-rows-fr + h-full).
          <Card
            key={q.target}
            {...clickableProps(() => setQuickAddOpen(true, q.target))}
            className={cn(
              'tile group/quick h-full min-h-14 flex-row items-center gap-3 rounded-2xl px-3 py-2',
              fill && 'col-span-2'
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
  )
}
