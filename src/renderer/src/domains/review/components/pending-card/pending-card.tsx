import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { fmtDayFull } from '@/lib/format/format'
import { PendingGroup } from '../pending-group'

/**
 * «Висить»: unanswered proposals, overdue tasks and the like, by group. A past week opened later shows the state on
 * the day it was first opened (`asOf`), and says so.
 */
export function PendingCard({
  pending,
  asOf,
  className
}: {
  pending: WeekSnapshot['pending']
  asOf?: number
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  const day = asOf ? fmtDayFull(asOf) : ''
  return (
    <ListCard title="Висить" className={className}>
      {pending.length === 0 ? (
        <CardEmptyText>
          {asOf
            ? `Станом на ${day} нічого не висіло.`
            : 'Нічого не висить — на відгуки відповіли, завдання вчасно.'}
        </CardEmptyText>
      ) : (
        <div className="flex flex-col gap-4">
          {asOf && <p className="text-caption text-muted-foreground">Станом на {day}</p>}
          {pending.map((g) => (
            <PendingGroup key={g.title} group={g} />
          ))}
        </div>
      )}
    </ListCard>
  )
}
