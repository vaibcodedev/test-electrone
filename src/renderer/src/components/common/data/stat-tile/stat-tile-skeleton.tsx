import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { StatTile } from './stat-tile'

/**
 * A low tile (StatTile `size="compact"`) while its numbers load: the same three lines and height, so the row under
 * the tiles does not jump when they arrive.
 */
export function StatTileSkeleton(): ReactElement {
  return (
    <StatTile
      size="compact"
      label={<Skeleton className="h-3.5 w-32" />}
      value={<Skeleton className="inline-block h-5.5 w-24 align-top" />}
      hint={<Skeleton className="h-3.5 w-24" />}
    />
  )
}
