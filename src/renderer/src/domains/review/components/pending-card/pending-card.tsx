import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { WeekSnapshot } from '@shared/domain/review'
import { EntityRow } from '@/components/common/record/entity-link'
import { Badge } from '@/components/ui/badge'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'

/** «Висить»: unanswered proposals, overdue tasks and the like, by group. */
export function PendingCard({
  pending,
  className
}: {
  pending: WeekSnapshot['pending']
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <ListCard title="Висить" className={className}>
      {pending.length === 0 ? (
        <CardEmptyText>Нічого не висить — на відгуки відповіли, завдання вчасно.</CardEmptyText>
      ) : (
        <div className="flex flex-col gap-4">
          {pending.map((g) => (
            <section key={g.title} className="flex flex-col gap-1">
              <h3 className="flex items-center gap-2 text-caption font-semibold text-muted-foreground">
                {g.title}
                <Badge variant="soft">{g.items.length}</Badge>
              </h3>
              <div className="-mx-2.5 flex flex-col">
                {g.items.map((i) => {
                  // main gives a route to rows that open a page instead of a record (subscriptions).
                  const route = i.route
                  return (
                    <EntityRow
                      key={`${i.type}:${i.id}`}
                      item={i}
                      onOpen={route ? () => navigate(route) : undefined}
                    />
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </ListCard>
  )
}
