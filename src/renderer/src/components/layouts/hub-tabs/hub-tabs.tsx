import { memo, useLayoutEffect, useRef, type ReactElement } from 'react'
import { Link, useLocation } from 'react-router'
import type { NavHubId } from '@shared/domain/system'
import { Button } from '@/components/ui/button'
import { hubTabs, hubTabsLabel } from './model'

/**
 * Links between the pages of one hub (Фінанси) that keep the query (the selected month). Links, not Radix
 * Tabs: there is no TabsContent here, so aria-controls would point nowhere. The selected one looks like a
 * selected segment (docs/design-system.md → Переключатели): raised neutral, not inverted.
 * Always one row: narrower than the tabs (960 with the AI chat) it scrolls sideways, fading at the edge that has
 * more; the current page's tab is brought into view. The open record (`?open=`) is not kept: it belongs to this
 * page's list, and switching it does not draw the tabs again.
 */
export function HubTabs({ hub }: { hub: NavHubId }): ReactElement {
  const { pathname, search } = useLocation()
  const params = new URLSearchParams(search)
  params.delete('open')
  const kept = params.size ? `?${params}` : ''
  return <HubTabsRow hub={hub} pathname={pathname} search={kept} />
}

const HubTabsRow = memo(function HubTabsRow({
  hub,
  pathname,
  search
}: {
  hub: NavHubId
  pathname: string
  search: string
}): ReactElement {
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    // `container: 'nearest'` scrolls this row alone, never the page (not in TypeScript's DOM types yet).
    const options: ScrollIntoViewOptions & { container: 'nearest' } = {
      block: 'nearest',
      inline: 'nearest',
      container: 'nearest',
      behavior: 'instant'
    }
    row.current?.querySelector('[aria-current="page"]')?.scrollIntoView(options)
  }, [pathname])
  return (
    <nav aria-label={hubTabsLabel(hub)} className="w-fit max-w-full rounded-3xl bg-surface">
      {/* The padding is the scroller's, so a focus ring is not clipped by it. */}
      <div
        ref={row}
        className="scroll-fade-x flex gap-1 overflow-x-auto rounded-3xl p-1 [scrollbar-width:none]"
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
      </div>
    </nav>
  )
})
