import type { ReactElement } from 'react'
import { Link, useLocation } from 'react-router'
import type { NavHubId } from '@shared/domain/system'
import { Button } from '@/components/ui/button'
import { hubTabs, hubTabsLabel } from './model'

/**
 * Links between the pages of one hub (Фінанси) that keep the query (the selected month). Links, not Radix
 * Tabs: there is no TabsContent here, so aria-controls would point nowhere. The selected one looks like a
 * selected segment (docs/design-system.md → Переключатели): raised neutral, not inverted.
 */
export function HubTabs({ hub }: { hub: NavHubId }): ReactElement {
  const { pathname, search } = useLocation()
  return (
    <nav
      aria-label={hubTabsLabel(hub)}
      className="flex w-fit flex-wrap gap-1 rounded-full bg-surface p-1"
    >
      {hubTabs(hub).map((l) => (
        <Button
          key={l.to}
          asChild
          size="sm"
          variant="ghost"
          className="font-normal text-muted-foreground hover:bg-transparent hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm aria-[current=page]:hover:bg-card dark:aria-[current=page]:bg-foreground/12 dark:aria-[current=page]:hover:bg-foreground/12"
        >
          <Link
            to={{ pathname: l.to, search }}
            aria-current={pathname === l.to ? 'page' : undefined}
          >
            {l.label}
          </Link>
        </Button>
      ))}
    </nav>
  )
}
