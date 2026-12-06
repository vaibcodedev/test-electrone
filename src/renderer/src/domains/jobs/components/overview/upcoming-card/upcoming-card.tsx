import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import type { JobsOverview } from '@shared/domain/jobs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { STAGE_KIND_LABEL, stageDate, stageRowText } from '../../../model/labels'
import { EventDate } from '@/components/common/data/event-date'

export function UpcomingCard({
  upcoming,
  className
}: {
  upcoming: JobsOverview['upcoming']
  /** Place on the overview grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Найближчі співбесіди й тестові</CardTitle>
        <CardAction>
          <Button variant="subtle" size="xs" onClick={() => navigate('/calendar')}>
            Календар
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {upcoming.length === 0 ? (
          <p className="text-body text-muted-foreground">
            Нічого не заплановано. Додайте етап у вакансії — він одразу з’явиться в календарі.
          </p>
        ) : (
          <ItemGroup className="gap-1.5">
            {upcoming.map((s) => {
              const text = stageRowText(s)
              return (
                <Item
                  key={s.id}
                  asChild
                  size="sm"
                  className="cursor-pointer gap-3 bg-card p-2.5 pr-4 hover:ring-1 hover:ring-border"
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => navigate(ENTITY_META.application.route(s.applicationId))}
                  >
                    <EventDate when={stageDate(s)} />
                    <ItemContent className="min-w-0 gap-1">
                      <ItemTitle className="w-full truncate">{text.title}</ItemTitle>
                      {text.description && (
                        <ItemDescription className="truncate text-caption">
                          {text.description}
                        </ItemDescription>
                      )}
                    </ItemContent>
                    <Badge variant={s.kind === 'test_task' ? 'warn' : 'info'}>
                      {STAGE_KIND_LABEL[s.kind]}
                    </Badge>
                  </button>
                </Item>
              )
            })}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}
