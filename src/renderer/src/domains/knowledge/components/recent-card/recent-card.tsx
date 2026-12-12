import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { EntitySummary } from '@shared/domain/common'
import { fmtRelative } from '@/lib/format/format'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import type { ListQuery } from '../../model/sections'
import { NoRows } from '../no-rows'
import { RECENT_MAX } from '../../model/sections'

/**
 * Last changed records of the knowledge sections. `onNewNote` — offered while the whole base is empty;
 * `creating` keeps it from making a second note while the first is on its way.
 */
export function RecentCard({
  items,
  query,
  onNewNote,
  creating,
  className
}: {
  items: EntitySummary[]
  query: ListQuery
  onNewNote?: () => void
  creating: boolean
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard title="Нещодавнє" className={className}>
      {items.length ? (
        <div className="-mx-2.5 flex flex-col">
          {items.map((r) => (
            <EntityRow
              key={`${r.type}:${r.id}`}
              item={r}
              trailing={
                <span className="text-meta text-muted-foreground">{fmtRelative(r.updatedAt)}</span>
              }
            />
          ))}
        </div>
      ) : (
        <NoRows query={query} stubs="entity" count={RECENT_MAX}>
          <div className="flex flex-col items-start gap-3">
            <CardEmptyText>
              Тут з’являться останні змінені записи з усіх розділів бази знань.
            </CardEmptyText>
            {onNewNote && (
              <Button variant="subtle" size="xs" disabled={creating} onClick={onNewNote}>
                <Plus /> Створити нотатку
              </Button>
            )}
          </div>
        </NoRows>
      )}
    </ListCard>
  )
}
