import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CompactStatTile } from './compact-stat-tile'
import { MUTED, type StatBadge, type StatTone } from './stat-tile-model'

export type { StatBadge, StatTone } from './stat-tile-model'

/**
 * Dashboard-style stat tile: label (`text-body font-medium`, muted) → big number
 * (`font-display text-headline tabular-nums`) → optional hint (docs/design-system.md → Списки и
 * плитки). `value` is any node: a string, `MoneyValue`, `MoneyLines compact` (it sets its own size).
 * One `ink` or `lime` tile per row at most — it is the row's accent. `empty` — a phrase instead of the value
 * («Оплат цього місяця ще немає») in the tile's muted tone: a zero would read as data; the hint is hidden then.
 *
 * `size="compact"` — a low summary row over a list (≈105px instead of ≈240): three lines of the same height in
 * every tile — the label (`text-caption`, with `badge` beside it: a warning such as «2 прострочені»), one main
 * figure (`text-stat-sm`), one hint line («+ 150 EUR», «з 12 усього»). Nothing wraps or leaves the tile: the label
 * and the hint end with «…», a long figure too (pass `MoneyValue` — the exact sum is in its tooltip). A tile
 * narrower than 17.5rem shows the badge short («⚠ 2», the words on hover and for a screen reader), so the hint line
 * stays whole. Several currencies are never mixed into one figure: the main one goes in `value`, the rest in
 * `hint`. A row of them goes in `StatTileRow`: narrower than 24rem the tiles turn to low «label — figure» lines.
 */
export function StatTile({
  label,
  value,
  hint,
  badge,
  tone = 'surface',
  size = 'default',
  empty,
  className
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  /** Compact only: a warning beside the label — «2 прострочені», short «2» in a narrow tile. */
  badge?: StatBadge
  tone?: StatTone
  size?: 'default' | 'compact'
  empty?: string
  className?: string
}): ReactElement {
  if (size === 'compact')
    return (
      <CompactStatTile
        label={label}
        value={value}
        hint={hint}
        badge={badge}
        tone={tone}
        empty={empty}
        className={className}
      />
    )
  return (
    <Card
      data-size={size}
      className={cn(
        'min-h-29.5 gap-2',
        tone === 'ink' && 'bg-ink text-ink-foreground',
        tone === 'lime' && 'bg-lime text-lime-foreground',
        className
      )}
    >
      {/* One row (the header's second, empty row added 6px), the label's own line and the figure from its capitals:
          label → figure is the label → value distance of a field (docs/design-system.md §8). */}
      <CardHeader className="grid-rows-none">
        <CardDescription className={cn('text-body leading-snug font-medium', MUTED[tone])}>
          {label}
        </CardDescription>
      </CardHeader>
      <CardContent className="min-w-0">
        {empty ? (
          <div className={cn('min-w-0 text-body trim-cap', MUTED[tone])}>{empty}</div>
        ) : (
          <>
            <div className="min-w-0 font-display text-headline leading-none tabular-nums trim-cap has-data-[slot=empty-value]:text-body">
              {value}
            </div>
            {hint && <div className={cn('mt-1.5 text-caption', MUTED[tone])}>{hint}</div>}
          </>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Small «label + number» cell inside a record (word, interview question): a compact `Card`, the
 * explanation in a tooltip (the cell is focusable, so the tooltip opens from the keyboard too).
 */
export function StatCell({
  label,
  value,
  hint
}: {
  label: string
  value: ReactNode
  hint: string
}): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Card className="cursor-help gap-0.5 rounded-2xl px-3 py-2.5" tabIndex={0}>
          <div className="text-meta text-muted-foreground">{label}</div>
          <div className="text-lead font-medium tabular-nums">{value}</div>
        </Card>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">{hint}</TooltipContent>
    </Tooltip>
  )
}
