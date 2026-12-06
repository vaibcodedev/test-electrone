import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import type { JobsOverview } from '@shared/domain/jobs'
import { fmtDay } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'

export function FollowUpsCard({
  followUps,
  className
}: {
  followUps: JobsOverview['followUps']
  /** Place on the overview grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  const [now] = useState(() => Date.now())
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Нагадати про себе</CardTitle>
        <CardDescription>Настав час нагадування або немає відповіді тиждень.</CardDescription>
        <CardAction>
          <Button
            variant="subtle"
            size="xs"
            onClick={() => navigate('/freelance/templates?purpose=jobs&situation=follow_up')}
          >
            Шаблони нагадувань
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {followUps.length === 0 ? (
          <p className="text-body text-muted-foreground">Нікого не треба наздоганяти.</p>
        ) : (
          <ItemGroup className="gap-1.5">
            {followUps.slice(0, 8).map((a) => (
              <Item
                key={a.id}
                asChild
                size="xs"
                className="cursor-pointer bg-card hover:ring-1 hover:ring-border"
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => navigate(ENTITY_META.application.route(a.id))}
                >
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full truncate font-normal">{a.title}</ItemTitle>
                    <ItemDescription className="truncate text-meta">
                      {a.company || 'Компанію не вказано'}
                      {a.appliedAt ? ` · надіслано ${fmtDay(a.appliedAt)}` : ''}
                    </ItemDescription>
                  </ItemContent>
                  {/* Due means «act now» (warn), not success; a future reminder stays neutral. */}
                  {a.followUpAt && (
                    <Badge variant={a.followUpAt <= now ? 'warn' : 'soft'}>
                      {fmtDay(a.followUpAt)}
                    </Badge>
                  )}
                </button>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}
