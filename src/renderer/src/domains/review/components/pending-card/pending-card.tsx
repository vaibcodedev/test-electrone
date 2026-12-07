import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { PendingGroup } from '../pending-group'

/** «Висить»: unanswered proposals, overdue tasks and the like, by group. */
export function PendingCard({
  pending,
  className
}: {
  pending: WeekSnapshot['pending']
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard title="Висить" className={className}>
      {pending.length === 0 ? (
        <CardEmptyText>Нічого не висить — на відгуки відповіли, завдання вчасно.</CardEmptyText>
      ) : (
        <div className="flex flex-col gap-4">
          {pending.map((g) => (
            <PendingGroup key={g.title} group={g} />
          ))}
        </div>
      )}
    </ListCard>
  )
}
