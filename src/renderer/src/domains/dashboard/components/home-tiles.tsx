import type { ReactElement } from 'react'
import { clickableProps } from '@/lib/platform/clickable'
import { cn } from '@/lib/utils'
import { useUi } from '@/stores/ui-store'
import { ENTITY_ICON } from '@/app/navigation'
import { QUICK_ROW_COLS, type QuickTile } from '../model/quick-tiles'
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
    <div className={cn('grid gap-3', cols, className)}>
      {tiles.map((q, i) => {
        const Icon = ENTITY_ICON[q.type]
        const fill = !wide && tiles.length % 2 === 1 && i === tiles.length - 1
        return (
          <Card
            key={q.target}
            {...clickableProps(() => setQuickAddOpen(true, q.target))}
            className={cn(
              'tile h-29.5 justify-between gap-0 rounded-3xl p-4',
              fill && 'col-span-2'
            )}
          >
            <span className="grid size-9 place-items-center rounded-xl bg-foreground/[0.07]">
              <Icon className="size-4 text-muted-foreground" />
            </span>
            <span className="text-lead leading-tight font-medium">{q.label}</span>
          </Card>
        )
      })}
    </div>
  )
}
