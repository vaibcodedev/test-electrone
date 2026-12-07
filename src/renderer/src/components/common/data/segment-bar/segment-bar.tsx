import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Progress } from '@/components/ui/progress'
import { SEGMENTS_MAX, SEGMENT_FILL, filledSegments } from './segment-bar-model'

/** Segmented progress (reference "Active order" bar) built from shadcn Progress segments. */
export function SegmentBar({
  value,
  total,
  segments = 4,
  className,
  tone = 'lime',
  states,
  label
}: {
  value: number
  total: number
  segments?: number
  className?: string
  /**
   * `lime` — on paper; `ink` — dark segments on the lime sidebar card (lime-foreground is the ink colour, so it
   * vanishes on an ink tile); `on-ink` — accent segments on an ink tile.
   */
  tone?: 'lime' | 'ink' | 'on-ink'
  /** Checklists (≤ 12 items): one segment per item, filled exactly where that item is done. More — one bar. */
  states?: boolean[]
  /** Name of the bar for screen readers; «Готово 3 з 5» when left out (a progressbar must have a name). */
  label?: string
}): ReactElement {
  const name = label ?? `Готово ${value} з ${total}`
  const ratio = total ? Math.min(1, value / total) : 0
  const fill = SEGMENT_FILL[tone]
  if (states && states.length > SEGMENTS_MAX) {
    return (
      <Progress
        value={ratio * 100}
        aria-label={name}
        className={cn('h-1.5 bg-current/15', fill, className)}
      />
    )
  }
  const perItem = !!states?.length
  const count = perItem ? states.length : segments
  const filled = filledSegments(value, ratio, count)
  return (
    <div
      className={cn('flex gap-1', className)}
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuenow={value}
      aria-valuemax={total}
    >
      {Array.from({ length: count }, (_, i) => {
        const on = perItem ? !!states[i] : i < filled
        return (
          <Progress
            key={i}
            value={on ? 100 : 0}
            aria-hidden
            className={cn(
              'h-1.5 flex-1 bg-current/15',
              fill,
              // An empty segment hides its indicator: anti-aliasing showed a hairline of colour at the edge.
              !on && '*:data-[slot=progress-indicator]:opacity-0'
            )}
          />
        )
      })}
    </div>
  )
}
