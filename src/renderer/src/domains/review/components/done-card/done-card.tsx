import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'

/** «Зроблено»: the week's closed tasks. */
export function DoneCard({
  done,
  className
}: {
  done: WeekSnapshot['done']
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  return (
    <ListCard title="Зроблено" className={className}>
      {done.length ? (
        <div className="-mx-2.5 flex flex-col">
          {done.map((i) => (
            <EntityRow key={`${i.type}:${i.id}`} item={i} />
          ))}
        </div>
      ) : (
        <CardEmptyText>Закриті завдання тижня з’являться тут.</CardEmptyText>
      )}
    </ListCard>
  )
}
