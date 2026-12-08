import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export type StatTone = 'surface' | 'ink' | 'lime'

/** Secondary text colour on each tile background. */
const MUTED: Record<StatTone, string> = {
  surface: 'text-muted-foreground',
  ink: 'text-ink-muted',
  lime: 'text-lime-foreground/85'
}

/**
 * Dashboard-style stat tile: label (`text-body font-medium`, muted) → big number
 * (`font-display text-headline tabular-nums`) → optional hint (docs/design-system.md → Списки и
 * плитки). `value` is any node: a string, `MoneyValue`, `MoneyLines compact` (it sets its own size).
 * One `ink` or `lime` tile per row at most — it is the row's accent. `empty` — a phrase instead of the value
 * («Оплат цього місяця ще немає») in the tile's muted tone: a zero would read as data; the hint is hidden then.
 *
 * `size="compact"` — a low summary row over a list (≈120px instead of ≈240): every part is one line — the label
 * (with `badge` beside it: a warning such as «2 прострочені»), one big main figure, one hint line («+ 150 EUR»,
 * «з 12 усього»). Nothing wraps or leaves the tile: the label and the hint end with «…», a long figure too (pass
 * `MoneyValue` — the exact sum is in its tooltip). Several currencies are never mixed into one figure: the main one
 * goes in `value`, the rest in `hint`.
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
  /** Beside the label (compact): a short warning `Badge`; it moves under the label when the tile is narrow. */
  badge?: ReactNode
  tone?: StatTone
  size?: 'default' | 'compact'
  empty?: string
  className?: string
}): ReactElement {
  const compact = size === 'compact'
  return (
    <Card
      data-size={size}
      className={cn(
        compact ? 'min-w-0 gap-1.5 py-4' : 'min-h-29.5 gap-2',
        tone === 'ink' && 'bg-ink text-ink-foreground',
        tone === 'lime' && 'bg-lime text-lime-foreground',
        className
      )}
    >
      <CardHeader className={cn(compact && 'flex min-w-0 flex-wrap items-center gap-2')}>
        <CardDescription
          className={cn('text-body font-medium', compact && 'min-w-0 truncate', MUTED[tone])}
        >
          {label}
        </CardDescription>
        {badge}
      </CardHeader>
      <CardContent className="min-w-0">
        {empty ? (
          <div className={cn('min-w-0 text-body', compact && 'truncate', MUTED[tone])}>{empty}</div>
        ) : (
          <>
            <div
              className={cn(
                'min-w-0 font-display text-headline leading-none tabular-nums',
                compact && 'overflow-x-clip text-ellipsis whitespace-nowrap'
              )}
            >
              {value}
            </div>
            {hint && (
              <div
                className={cn('mt-1.5 text-caption', compact && 'min-w-0 truncate', MUTED[tone])}
              >
                {hint}
              </div>
            )}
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
