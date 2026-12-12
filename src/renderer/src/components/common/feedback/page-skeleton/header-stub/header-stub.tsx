import type { ReactElement } from 'react'
import type { NavHubId } from '@shared/domain/system'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/layouts/page'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { StatTileRow, StatTileSkeleton } from '@/components/common/data/stat-tile'
import { cn } from '@/lib/utils'
import type { SkeletonHeader, SkeletonShape } from '../page-skeleton-model'

/** The summary row's columns as the pages lay it out (one row at full width). */
const STAT_COLS: Record<NonNullable<SkeletonHeader['stats']>, string> = {
  2: '@sm:grid-cols-2',
  3: '@sm:grid-cols-2 @2xl:grid-cols-3',
  4: '@sm:grid-cols-2 @3xl:grid-cols-4'
}

/** `bands` as heights: a count means rows of `h-8` controls. */
const bandHeights = (bands: SkeletonHeader['bands']): readonly number[] =>
  typeof bands === 'number' ? Array.from({ length: bands }, () => 32) : (bands ?? [])

/**
 * The page's PageHeader before the page arrives: the real header (paddings, title row, subtitle line, gaps) with
 * stubs in it — bars sit inline in the title and subtitle, so each line is exactly as tall as its text will be —
 * then the real hub tab row (it needs no data), the summary tiles and the filter row stub. The page replaces it without a jump.
 */
export function HeaderStub({ shape }: { shape?: SkeletonShape }): ReactElement {
  const { header, hub, filters } = shape ?? {}
  const actions = header?.actions ?? 1
  return (
    <PageHeader
      title={<Skeleton inline className="h-9 w-56 rounded-2xl align-top" />}
      subtitle={
        (header?.subtitle ?? true) && (
          <Skeleton inline className="h-3.5 w-104 max-w-full rounded-full" />
        )
      }
      actions={
        actions > 0 &&
        Array.from({ length: actions }, (_, i) => (
          <Skeleton
            key={i}
            className={cn('h-9 rounded-full', i === actions - 1 ? 'w-32' : 'w-28')}
          />
        ))
      }
    >
      {hub && <HubTabs hub={hub as NavHubId} />}
      {header?.stats && (
        <StatTileRow className={STAT_COLS[header.stats]}>
          {Array.from({ length: header.stats }, (_, i) => (
            <StatTileSkeleton key={i} />
          ))}
        </StatTileRow>
      )}
      {bandHeights(header?.bands).map((height, i) => (
        <Skeleton
          key={i}
          className={cn(height > 40 ? 'rounded-3xl' : 'rounded-full')}
          style={{ height }}
        />
      ))}
      {filters && (
        // FilterBar's row: chips on the left, TagFilter and SearchInput (h-8 w-72) on the right.
        <div className={cn('flex items-start gap-2', filters.hidden && 'invisible')}>
          {Array.from({ length: filters.chips ?? 0 }, (_, i) => (
            <Skeleton key={i} className={cn('h-8 rounded-full', i === 0 ? 'w-14' : 'w-24')} />
          ))}
          <div className="ml-auto flex gap-2">
            {filters.tags && <Skeleton className="h-8 w-24 rounded-full" />}
            <Skeleton className="h-8 w-72 rounded-full" />
          </div>
        </div>
      )}
    </PageHeader>
  )
}
