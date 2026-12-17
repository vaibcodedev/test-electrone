import type { ReactElement } from 'react'
import { Bug } from 'lucide-react'
import type { Problem } from '@shared/domain/problems'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Badge } from '@/components/ui/badge'
import type { ListQuery } from '../../model/sections'
import { NoRows } from '../no-rows'
import { OPEN_PROBLEMS_MAX } from '../../model/sections'

/** Problems without a solution yet. `allResolved` — there are problems and every one is solved. */
export function OpenProblemsCard({
  problems,
  openCount,
  allResolved,
  query,
  className
}: {
  problems: Pick<Problem, 'id' | 'title' | 'context' | 'updatedAt'>[]
  openCount: number
  allResolved: boolean
  query: ListQuery
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard
      title="Шукаю рішення"
      className={className}
      action={
        openCount > 0 && (
          <Badge variant="destructive">
            <Bug /> {openCount}
          </Badge>
        )
      }
    >
      {problems.length ? (
        <div className="-mx-2.5 flex flex-col">
          {problems.map((f) => (
            <EntityRow
              key={f.id}
              item={{
                type: 'problem',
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
        <NoRows query={query} stubs="entity" count={OPEN_PROBLEMS_MAX}>
          <CardEmptyText>
            {allResolved
              ? 'Усе вирішено. Щоб повернутися до проблеми пізніше, зніміть у записі позначку «Вирішено».'
              : 'Тут з’являться проблеми, рішення яких ще шукаєте.'}
          </CardEmptyText>
        </NoRows>
      )}
    </ListCard>
  )
}
