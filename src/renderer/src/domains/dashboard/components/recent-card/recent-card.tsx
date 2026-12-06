import type { ReactElement } from 'react'
import type { DashboardData } from '@shared/domain/system'
import { fmtRelative } from '@/lib/format/format'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { LIST_LIMIT } from '../../model/home-lists'

/** The records changed last, newest first. */
export function RecentCard({
  recent,
  className
}: Pick<DashboardData, 'recent'> & {
  /** Place on the home grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard title="Нещодавно змінювалось" className={className}>
      {recent.length ? (
        <div className="-mx-2.5 flex flex-col">
          {recent.slice(0, LIST_LIMIT).map((r) => (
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
        <CardEmptyText>Тут з’являться записи, які ви змінювали останніми.</CardEmptyText>
      )}
    </ListCard>
  )
}
