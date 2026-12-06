import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Package } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import type { Library } from '@shared/domain/libraries'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import type { ListQuery } from '../../model/sections'
import { NoRows } from '../no-rows'

/** Libraries marked «Хочу спробувати», as chips that open the record. */
export function WantLibrariesCard({
  libraries,
  query,
  className
}: {
  libraries: Pick<Library, 'id' | 'name'>[]
  query: ListQuery
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <ListCard
      title="Хочу спробувати"
      className={className}
      action={
        <Button variant="subtle" size="xs" onClick={() => navigate('/libraries')}>
          Усі бібліотеки
        </Button>
      }
    >
      {libraries.length ? (
        <div className="flex flex-wrap gap-2">
          {libraries.map((l) => (
            <Button
              key={l.id}
              variant="soft"
              size="sm"
              className="max-w-full bg-card font-normal hover:ring-1 hover:ring-border"
              title={l.name}
              onClick={() => navigate(ENTITY_META.library.route(l.id))}
            >
              <Package />
              <span className="truncate">{l.name}</span>
            </Button>
          ))}
        </div>
      ) : (
        <NoRows query={query} stubs="chips">
          <CardEmptyText>
            Позначте бібліотеку статусом «Хочу спробувати» — список збереться тут.
          </CardEmptyText>
        </NoRows>
      )}
    </ListCard>
  )
}
