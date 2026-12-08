import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription } from '@/components/ui/card'
import { MUTED, type StatTone } from './stat-tile-model'

/**
 * The low tile of StatTile `size="compact"` (see StatTile): label · figure · hint, one line each and the same
 * height in every tile. `empty` stands on the figure's line in words. The badge is rendered twice, one copy
 * `hidden` at any width (out of the accessibility tree too): beside the label from 17.5rem, at the end of the hint
 * line below that.
 */
export function CompactStatTile({
  label,
  value,
  hint,
  badge,
  tone,
  empty,
  className
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  badge?: ReactNode
  tone: StatTone
  empty?: string
  className?: string
}): ReactElement {
  return (
    <Card
      data-size="compact"
      className={cn(
        '@container/tile min-w-0 gap-0 py-4',
        tone === 'ink' && 'bg-ink text-ink-foreground',
        tone === 'lime' && 'bg-lime text-lime-foreground',
        className
      )}
    >
      <CardContent className="flex min-w-0 flex-col">
        <div className="flex h-5 min-w-0 items-center gap-2">
          <CardDescription className={cn('min-w-0 truncate font-medium', MUTED[tone])}>
            {label}
          </CardDescription>
          {badge && <span className="hidden shrink-0 @[17.5rem]/tile:flex">{badge}</span>}
        </div>
        {/* -mx-1 px-1: the clip keeps room for the focus ring of a focusable figure (MoneyValue). */}
        <div
          className={cn(
            '-mx-1 mt-2 h-5.5 min-w-0 overflow-x-clip px-1 text-ellipsis whitespace-nowrap',
            empty ? ['text-body', MUTED[tone]] : 'font-display text-stat-sm tabular-nums',
            // After the size: a type role brings its own line height.
            'leading-5.5'
          )}
        >
          {empty ?? value}
        </div>
        <div className={cn('mt-2 flex h-5 min-w-0 items-center gap-2 text-caption', MUTED[tone])}>
          {hint && !empty && <span className="min-w-0 truncate">{hint}</span>}
          {badge && <span className="flex shrink-0 @[17.5rem]/tile:hidden">{badge}</span>}
        </div>
      </CardContent>
    </Card>
  )
}
