import type { ReactElement } from 'react'
import type { NavHubId } from '@shared/domain/system'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/layouts/page'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { FilterBar } from '@/components/common/data/filter-bar'
import {
  SHORT_WINDOW_HIDDEN,
  StatTileRow,
  StatTileSkeleton
} from '@/components/common/data/stat-tile'
import { useUrlParams } from '@/hooks/nav/use-url-params'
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
 * then the real hub tab row (it needs no data), the summary tiles and the toolbar with stubs. The page replaces it without a jump.
 */
export function HeaderStub({ shape }: { shape?: SkeletonShape }): ReactElement {
  const { header, hub, filters } = shape ?? {}
  const actions = header?.actions ?? 1
  const [params] = useUrlParams()
  const yieldStats = !!header?.statsYieldOpen && params.has('open')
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
        <StatTileRow className={cn(STAT_COLS[header.stats], yieldStats && SHORT_WINDOW_HIDDEN)}>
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
        // The real toolbar (FilterBar) with stubs in it, so it lays them out and wraps them as the page will: the
        // field on the left, chips, TagFilter and SearchInput (w-72) on the right — all of the row's height (h-9).
        <FilterBar
          emptyBase={filters.hidden}
          add={filters.add && <Skeleton className="h-9 max-w-xl rounded-full" />}
          chips={
            !!filters.chips &&
            Array.from({ length: filters.chips }, (_, i) => (
              <Skeleton key={i} className={cn('h-9 rounded-full', i === 0 ? 'w-14' : 'w-24')} />
            ))
          }
          trailing={
            filters.search !== false && (
              <>
                {filters.tags && <Skeleton className="h-9 w-24 rounded-full" />}
                <Skeleton className="h-9 w-72 max-w-full shrink rounded-full" />
              </>
            )
          }
        />
      )}
    </PageHeader>
  )
}
