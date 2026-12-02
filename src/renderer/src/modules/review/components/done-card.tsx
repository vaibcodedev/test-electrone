import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { EntityRow } from '@/components/common/record/entity-link'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'

/** «Зроблено»: the week's closed tasks. */
export function DoneCard({ done }: { done: WeekSnapshot['done'] }): ReactElement {
  return (
    <ListCard title="Зроблено" className="col-span-3">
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
