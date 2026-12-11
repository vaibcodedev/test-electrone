import type { ReactElement } from 'react'
import type { AfterUpdateAction } from '@shared/domain/whats-new'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { STEP_LOOK } from '../../model/whats-new'

/**
 * The steps an update brought, each with the state Vault itself sees — the person never ticks anything. Only a step
 * automation cannot do has a button, and it leads to the exact place.
 */
export function AfterUpdateSteps({
  actions,
  onGo
}: {
  actions: readonly AfterUpdateAction[]
  onGo: (route: string) => void
}): ReactElement {
  return (
    <ItemGroup className="gap-2" aria-label="Після оновлення">
      {actions.map((a) => {
        const look = STEP_LOOK[a.state]
        return (
          <Item key={a.id} variant="muted" size="sm" className="items-start" data-step={a.state}>
            <ItemMedia variant="icon">
              {look.icon ? <look.icon aria-hidden /> : <Spinner aria-hidden />}
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="flex-wrap">
                {a.title}
                <Badge variant={look.badge}>{look.label}</Badge>
              </ItemTitle>
              <ItemDescription className="line-clamp-none">{a.text}</ItemDescription>
              {a.note && <ItemDescription className="line-clamp-none">{a.note}</ItemDescription>}
            </ItemContent>
            {a.button && (
              <ItemActions>
                <Button variant="subtle" size="sm" onClick={() => onGo(a.button?.route ?? '/')}>
                  {a.button.label}
                </Button>
              </ItemActions>
            )}
          </Item>
        )
      })}
    </ItemGroup>
  )
}
