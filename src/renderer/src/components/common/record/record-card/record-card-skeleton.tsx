import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { recordCardVariants, type RecordCardVariants } from './record-card-model'

/**
 * A RecordCard while its record loads: the same grid, padding and slot rows (title, description, bottom line), so
 * the real card replaces it without a jump. `className` — the height of the real cards of the page.
 */
export function RecordCardSkeleton({
  layout,
  density,
  className
}: Pick<RecordCardVariants, 'layout' | 'density'> & { className?: string }): ReactElement {
  return (
    <Card
      aria-hidden
      data-card="record-skeleton"
      className={cn(recordCardVariants({ layout, density }), className)}
    >
      {layout === 'row' && (
        <Skeleton className="mr-3 size-10 self-start rounded-full bg-foreground/7 [grid-area:media]" />
      )}
      {layout === 'media' && (
        <Skeleton className="mb-3 aspect-4/3 rounded-xl bg-foreground/7 [grid-area:media]" />
      )}
      <Skeleton className="h-4 w-3/4 rounded-full bg-foreground/7 [grid-area:title]" />
      <Skeleton className="mt-2.5 h-3 w-1/2 rounded-full bg-foreground/7 [grid-area:desc]" />
      <Skeleton className="mt-4 h-3 w-1/3 rounded-full bg-foreground/7 [grid-area:meta]" />
    </Card>
  )
}
