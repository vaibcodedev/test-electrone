import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Copy } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import type { CopiedItem } from '@shared/api'
import { plural } from '@/lib/format/format'
import { ENTITY_ICON } from '@/app/navigation'
import { IconAction } from '@/components/common/actions/icon-action'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { TIMES, type ListQuery } from '../../model/sections'
import { NoRows } from '../no-rows'

/** Snippets and Claude prompts ordered by how often they were copied (sorted and cut on the server). */
export function MostCopiedCard({
  items,
  query,
  onCopy,
  className
}: {
  items: CopiedItem[]
  query: ListQuery
  onCopy: (item: CopiedItem) => void
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <ListCard title="Часто копіюю" className={className}>
      {items.length ? (
        <ItemGroup className="gap-1.5">
          {items.map((x) => {
            const Icon = ENTITY_ICON[x.type]
            return (
              <Item key={`${x.type}:${x.id}`} size="xs" className="group bg-card">
                <Icon className="size-4 text-muted-foreground" />
                <ItemContent className="min-w-0 gap-0">
                  <ItemTitle className="w-full truncate font-normal">
                    <Button
                      variant="link"
                      className="h-auto truncate p-0 text-body font-normal no-underline hover:underline"
                      title={x.title}
                      onClick={() => navigate(ENTITY_META[x.type].route(x.id))}
                    >
                      {x.title}
                    </Button>
                  </ItemTitle>
                  <ItemDescription className="text-meta">
                    {x.sub} · {x.count} {plural(x.count, TIMES)}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <IconAction label="Скопіювати" size="icon-sm" onClick={() => onCopy(x)}>
                    <Copy />
                  </IconAction>
                </ItemActions>
              </Item>
            )
          })}
        </ItemGroup>
      ) : (
        <NoRows query={query}>
          <CardEmptyText>
            Копіюйте сніпети й промти кнопкою — найпотрібніші зберуться тут.
          </CardEmptyText>
        </NoRows>
      )}
    </ListCard>
  )
}
