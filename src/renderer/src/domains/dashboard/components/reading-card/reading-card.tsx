import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import type { DashboardData } from '@shared/domain/system'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Progress } from '@/components/ui/progress'
import { RowLink } from '../row-link'
import { RecordMenu } from '@/components/common/record-menu'
import { homeMenus } from '../../model/home-lists'

/** Bookmarks marked «читаю», each with its reading progress. */
export function ReadingCard({
  reading,
  className
}: Pick<DashboardData, 'reading'> & { className?: string }): ReactElement {
  const navigate = useNavigate()
  const menu = homeMenus().bookmark
  return (
    <ListCard title="Читаю зараз" className={className}>
      {reading.length ? (
        <ItemGroup className="gap-2">
          {reading.map((b) => (
            <RecordMenu
              asChild
              key={b.id}
              def={menu}
              record={b}
              ctx={{ onOpen: () => navigate(ENTITY_META.bookmark.route(b.id)) }}
            >
              <RowLink
                to={ENTITY_META.bookmark.route(b.id)}
                className="bg-foreground/6 [button]:hover:bg-foreground/10"
              >
                <ItemContent className="min-w-0">
                  <ItemTitle className="w-full truncate font-normal">{b.title}</ItemTitle>
                </ItemContent>
                {/* Progress is always signed (§7): the number for the eye, the label for a screen reader. */}
                <Progress
                  value={b.progress}
                  aria-label={`Прочитано ${b.progress}%`}
                  className="h-1.5 w-20 bg-surface *:data-[slot=progress-indicator]:bg-chart-1"
                />
                <span className="w-9 text-right text-meta tabular-nums text-muted-foreground">
                  {b.progress}%
                </span>
              </RowLink>
            </RecordMenu>
          ))}
        </ItemGroup>
      ) : (
        <CardEmptyText>Позначте закладку «читаю» — прогрес буде тут.</CardEmptyText>
      )}
    </ListCard>
  )
}
