import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'

/**
 * The palette of a design as one strip of segments under its picture. Separate segments with gaps and an
 * inset hairline: a row of overlapping dots read as a switch, a filled bar would read as progress. No colours —
 * an empty slot of the same height, so tiles in a row stay level. Decorative: the tile itself is the button;
 * hex values with copying are in the design pane.
 */
export function PaletteStrip({
  colors,
  max = 6,
  className
}: {
  colors: string[]
  max?: number
  className?: string
}): ReactElement {
  return (
    <div data-slot="palette-strip" aria-hidden className={cn('flex h-2 gap-0.5', className)}>
      {colors.slice(0, max).map((c) => (
        <span
          key={c}
          className="flex-1 rounded-[3px] ring-1 ring-foreground/10 ring-inset"
          style={{ background: c }}
        />
      ))}
    </div>
  )
}
