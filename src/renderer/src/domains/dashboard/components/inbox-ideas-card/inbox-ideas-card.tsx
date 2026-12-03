import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import type { DashboardData } from '@shared/domain/system'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import { RecordMenu } from '@/components/common/record-menu'
import { homeMenus } from '../../model/home-lists'

/** Ideas still in the inbox, as chips that open them (with the idea's record menu). */
export function InboxIdeasCard({
  ideas,
  className
}: {
  ideas: DashboardData['inboxIdeas']
  /** Column span from the home grid (layout.ts). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  const menu = homeMenus().idea
  return (
    <ListCard
      title="Ідеї у вхідних"
      className={className}
      action={
        <Button variant="subtle" size="xs" onClick={() => navigate('/ideas')}>
          Усі ідеї
        </Button>
      }
    >
      {ideas.length ? (
        <div className="flex flex-wrap gap-2">
          {ideas.map((i) => (
            <RecordMenu
              asChild
              key={i.id}
              def={menu}
              record={i}
              ctx={{ onOpen: () => navigate(ENTITY_META.idea.route(i.id)) }}
            >
              <Button
                variant="soft"
                size="sm"
                className="max-w-full bg-card font-normal hover:ring-1 hover:ring-border"
                title={i.title}
                onClick={() => navigate(ENTITY_META.idea.route(i.id))}
              >
                <span className="truncate">{i.title}</span>
              </Button>
            </RecordMenu>
          ))}
        </div>
      ) : (
        <CardEmptyText>
          Вхідні порожні. Глобальна комбінація клавіш швидкого додавання працює навіть із трею.
        </CardEmptyText>
      )}
    </ListCard>
  )
}
