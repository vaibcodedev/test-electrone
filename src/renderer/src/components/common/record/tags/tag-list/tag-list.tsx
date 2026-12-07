import type { ReactElement } from 'react'
import type { Tag } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { TagChip } from '../tag-chip'

export function TagList({
  tags,
  max = 4,
  className
}: {
  tags: Tag[]
  max?: number
  className?: string
}): ReactElement | null {
  if (!tags.length) return null
  return (
    <div className={cn('flex min-w-0 max-w-full flex-wrap items-center gap-1', className)}>
      {tags.slice(0, max).map((t) => (
        // Rows sit on the same surface as a soft badge, so the chip gets its own tint (and an ink one in active rows).
        <TagChip
          key={t.id}
          tag={t}
          className="h-5 px-2 bg-foreground/[0.07] in-data-active:bg-ink-foreground/12 in-data-active:text-ink-foreground"
        />
      ))}
      {/* In an active (ink) row the count takes the ink muted colour, like the chips: muted-foreground was ≈2:1 there.
          Never shrinks or wraps: a squeezed row stacked «+10» into a column. */}
      {tags.length > max && (
        <span className="shrink-0 text-meta whitespace-nowrap text-muted-foreground in-data-active:text-ink-muted">
          +{tags.length - max}
        </span>
      )}
    </div>
  )
}
