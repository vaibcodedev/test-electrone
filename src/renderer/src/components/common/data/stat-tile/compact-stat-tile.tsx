import type { ReactElement, ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription } from '@/components/ui/card'
import { MUTED, type StatBadge, type StatTone } from './stat-tile-model'

/**
 * The low tile of StatTile `size="compact"` (see StatTile): label · figure · hint, one line each and the same
 * height in every tile. `empty` stands on the figure's line in words. The warning badge stands beside the label:
 * in full words from 17.5rem, narrower as «⚠ 2» (the words for a screen reader and on hover) — at the end of the hint
 * line it cut the hint («+ 8 400 EUR…»). In a narrow row (StatTileRow narrower than 24rem: a window of 960 with the
 * AI chat) the tile is one low line «label — figure» with the short badge (the label shares its line with the
 * figure), the hint only for a screen reader: four tiles of full height one under another pushed the list off the
 * first screen. `!` on the badges: two container queries meet there, the narrow row wins.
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
  badge?: StatBadge
  tone: StatTone
  empty?: string
  className?: string
}): ReactElement {
  return (
    <Card
      data-size="compact"
      className={cn(
        '@container/tile min-w-0 gap-0 py-4 @max-sm/stats:rounded-2xl @max-sm/stats:py-3',
        tone === 'ink' && 'bg-ink text-ink-foreground',
        tone === 'lime' && 'bg-lime text-lime-foreground',
        className
      )}
    >
      <CardContent className="flex min-w-0 flex-col @max-sm/stats:flex-row @max-sm/stats:items-center @max-sm/stats:gap-3 @max-sm/stats:px-4">
        <div className="flex h-5 min-w-0 items-center gap-2 @max-sm/stats:flex-1">
          {/* A label cut with «…» (a narrow row with a badge) keeps its words on hover. */}
          <CardDescription
            className={cn('min-w-0 truncate font-medium', MUTED[tone])}
            title={typeof label === 'string' ? label : undefined}
          >
            {label}
          </CardDescription>
          {badge && (
            <>
              <Badge
                variant="warn"
                className="hidden @[17.5rem]/tile:inline-flex @max-sm/stats:hidden!"
              >
                {badge.text}
              </Badge>
              <Badge
                variant="warn"
                title={badge.text}
                className="@[17.5rem]/tile:hidden @max-sm/stats:inline-flex!"
              >
                <TriangleAlert aria-hidden />
                <span aria-hidden>{badge.short}</span>
                <span className="sr-only">{badge.text}</span>
              </Badge>
            </>
          )}
        </div>
        {/* -mx-1 px-1: the clip keeps room for the focus ring of a focusable figure (MoneyValue). */}
        <div
          className={cn(
            '-mx-1 mt-2 h-5.5 min-w-0 overflow-x-clip px-1 text-ellipsis whitespace-nowrap @max-sm/stats:mt-0 @max-sm/stats:max-w-[65%] @max-sm/stats:shrink-0',
            empty
              ? ['text-body', MUTED[tone]]
              : 'font-display text-stat-sm tabular-nums @max-sm/stats:text-lead',
            // After the size: a type role brings its own line height.
            'leading-5.5'
          )}
        >
          {empty ?? value}
        </div>
        <div
          className={cn(
            'mt-2 flex h-5 min-w-0 items-center text-caption @max-sm/stats:sr-only',
            MUTED[tone]
          )}
        >
          {hint && !empty && <span className="min-w-0 truncate">{hint}</span>}
        </div>
      </CardContent>
    </Card>
  )
}
