import type { ReactElement } from 'react'
import { Bug } from 'lucide-react'
import type { Fix } from '@shared/domain/fixes'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Badge } from '@/components/ui/badge'
import type { ListQuery } from '../../model/sections'
import { NoRows } from '../no-rows'
import { OPEN_FIXES_MAX } from '../../model/sections'

/** Errors without a solution yet. `allResolved` — there are errors and every one is solved. */
export function OpenFixesCard({
  fixes,
  openCount,
  allResolved,
  query,
  className
}: {
  fixes: Pick<Fix, 'id' | 'title' | 'context' | 'updatedAt'>[]
  openCount: number
  allResolved: boolean
  query: ListQuery
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard
      title="Невирішені помилки"
      className={className}
      action={
        openCount > 0 && (
          <Badge variant="destructive">
            <Bug /> {openCount}
          </Badge>
        )
      }
    >
      {fixes.length ? (
        <div className="-mx-2.5 flex flex-col">
          {fixes.map((f) => (
            <EntityRow
              key={f.id}
              item={{
                type: 'fix',
                id: f.id,
                title: f.title,
                subtitle: f.context || undefined,
                updatedAt: f.updatedAt
              }}
            />
          ))}
        </div>
      ) : (
        // The phrase depends on the counts too: «Усе вирішено» flashed while the list was still loading.
        <NoRows query={query} stubs="entity" count={OPEN_FIXES_MAX}>
          <CardEmptyText>
            {allResolved
              ? 'Усе вирішено. Щоб повернутися до проблеми пізніше, зніміть у записі позначку «Вирішено».'
              : 'Тут з’являться помилки, які ще не вирішено.'}
          </CardEmptyText>
        </NoRows>
      )}
    </ListCard>
  )
}
