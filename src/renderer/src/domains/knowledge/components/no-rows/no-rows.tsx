import type { ReactElement, ReactNode } from 'react'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { EntityRowSkeleton } from '@/components/common/record/entity-row-skeleton'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { ListQuery } from '../../model/sections'

const ROW_STUBS = (
  <div className="flex flex-col gap-1.5">
    {[0, 1, 2].map((i) => (
      // bg-card: the default surface stub would melt into the surface card.
      <RowSkeleton key={i} height={40} className="bg-card" />
    ))}
  </div>
)

/** EntityRow lists (recent, open problems): the rows' own Item, in the card's `-mx-2.5` column. */
function entityStubs(count: number): ReactElement {
  return (
    <div className="-mx-2.5 flex flex-col">
      {Array.from({ length: count }, (_, i) => (
        <EntityRowSkeleton key={i} />
      ))}
    </div>
  )
}

const CHIP_STUBS = (
  <div className="flex flex-wrap gap-2">
    {[0, 1, 2, 3, 4].map((i) => (
      <Skeleton key={i} className="h-8 w-24 rounded-full" />
    ))}
  </div>
)

/**
 * A list card with no rows to show: stubs while the query loads, an error with «Повторити», and only then
 * the empty phrase — otherwise the card claimed there was nothing while the data was still on its way.
 * `stubs`: rows for a list, `entity` for a list of EntityRow (`count` — as many as the card shows at most: the usual
 * card is full, and the cards of a row share its height), chips for a row of buttons.
 */
export function NoRows({
  query,
  stubs = 'rows',
  count = 3,
  children
}: {
  query: ListQuery
  stubs?: 'rows' | 'entity' | 'chips'
  count?: number
  children: ReactNode
}): ReactElement {
  if (query.isLoading)
    return stubs === 'chips' ? CHIP_STUBS : stubs === 'entity' ? entityStubs(count) : ROW_STUBS
  if (query.isError)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <CardEmptyText>Не вдалося завантажити.</CardEmptyText>
        <Button variant="subtle" size="xs" onClick={() => void query.refetch()}>
          Повторити
        </Button>
      </div>
    )
  return <>{children}</>
}
