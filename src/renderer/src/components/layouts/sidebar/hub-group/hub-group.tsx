import type { ReactElement } from 'react'
import { Link, useNavigate } from 'react-router'
import { Archive, ChevronRight, Plus } from 'lucide-react'
import type { NavHub } from '@/app/navigation'
import { cn } from '@/lib/utils'
import { useUi } from '@/stores/ui-store'
import { presenceProps, usePresenceList } from '@/hooks/ui/use-presence-list'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator
} from '@/components/ui/sidebar'
import { NavHideMenu } from '../nav-hide-menu'
import { NavCount } from '../nav-count'
import { useHubNav } from '../use-hub-nav'
import { hubItemKey, platformPath, type HubGroupProps } from '../hub-model'

/** Hub icon: on the active (inverted) pill it takes the pill's text colour, otherwise it vanished. */
function HubIcon({
  hub,
  atOverview,
  activeHub
}: {
  hub: NavHub
  atOverview: boolean
  activeHub: boolean
}): ReactElement {
  return (
    <hub.icon
      className={
        atOverview ? 'text-current' : activeHub ? 'text-foreground' : 'text-muted-foreground'
      }
    />
  )
}

/** Expanded sidebar: one collapsible hub (shadcn Collapsible + SidebarMenuSub). */
export function HubGroup({ hub, pathname, presence }: HubGroupProps): ReactElement {
  const navigate = useNavigate()
  const open = useUi((s) => s.openHubs[hub.id] ?? false)
  const setHubOpen = useUi((s) => s.setHubOpen)
  const setPlatformDialog = useUi((s) => s.setPlatformDialogOpen)
  const { activeHub, atOverview, isActive, current, platforms, archivedCount } = useHubNav(
    hub,
    pathname
  )
  // Sections switched off in «Меню» fold away instead of vanishing.
  const items = usePresenceList(hub.items, hubItemKey)
  const hubClass = cn('font-medium', activeHub && !open && 'bg-sidebar-accent')
  const title = (
    <>
      <HubIcon hub={hub} atOverview={atOverview} activeHub={activeHub} />
      <span>{hub.title}</span>
    </>
  )

  return (
    <Collapsible open={open} onOpenChange={(o) => setHubOpen(hub.id, o)} asChild>
      <SidebarMenuItem {...presence}>
        {hub.overview ? (
          <>
            <NavHideMenu place={{ hub: hub.id }} label={hub.title}>
              <SidebarMenuButton
                isActive={atOverview}
                aria-current={atOverview ? 'page' : undefined}
                className={hubClass}
                data-nav-hub={hub.id}
                data-preload-route={hub.overview}
                onClick={() => {
                  navigate(hub.overview!)
                  setHubOpen(hub.id, true)
                }}
              >
                {title}
              </SidebarMenuButton>
            </NavHideMenu>
            <CollapsibleTrigger asChild>
              <SidebarMenuAction
                className="data-[state=open]:[&>svg]:rotate-90 [&>svg]:transition-transform"
                aria-label={`${open ? 'Згорнути' : 'Розгорнути'} «${hub.title}»`}
              >
                <ChevronRight />
              </SidebarMenuAction>
            </CollapsibleTrigger>
          </>
        ) : (
          <>
            {/* No overview: the title itself folds the hub (aria-expanded from Radix), one Tab stop instead of
                two doing the same; the chevron only shows the state. */}
            <NavHideMenu place={{ hub: hub.id }} label={hub.title}>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton className={hubClass} data-nav-hub={hub.id}>
                  {title}
                </SidebarMenuButton>
              </CollapsibleTrigger>
            </NavHideMenu>
            <SidebarMenuAction
              asChild
              aria-hidden
              data-state={open ? 'open' : 'closed'}
              className="pointer-events-none data-[state=open]:[&>svg]:rotate-90 [&>svg]:transition-transform"
            >
              <span>
                <ChevronRight />
              </span>
            </SidebarMenuAction>
          </>
        )}
        <CollapsibleContent>
          <SidebarMenuSub className="mr-0 gap-0.5 pr-0">
            {hub.platforms &&
              platforms.map((p) => {
                const path = platformPath(p.id)
                return (
                  <SidebarMenuSubItem key={p.id}>
                    <SidebarMenuSubButton asChild isActive={isActive(path)}>
                      <Link to={path} aria-current={current(path)}>
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: p.color ?? 'var(--muted-foreground)' }}
                        />
                        <span className="truncate" title={p.name}>
                          {p.name}
                        </span>
                      </Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                )
              })}
            {hub.platforms && (
              <SidebarMenuSubItem>
                <SidebarMenuSubButton asChild>
                  {/* An action, not one more platform: verb label and muted colour over the sub-button's own. */}
                  <button
                    type="button"
                    className="w-full text-muted-foreground!"
                    onClick={() => setPlatformDialog(true)}
                  >
                    <Plus className="text-muted-foreground!" />
                    <span>Додати платформу</span>
                  </button>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            )}
            {hub.platforms && archivedCount > 0 && (
              <SidebarMenuSubItem>
                <SidebarMenuSubButton asChild>
                  {/* A hash on /freelance, not a page of its own: never aria-current. */}
                  <Link to="/freelance#archived" className="text-muted-foreground">
                    <Archive />
                    <span className="truncate">Архів</span>
                    <span className="ml-auto text-meta tabular-nums">{archivedCount}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            )}
            {hub.platforms && <SidebarSeparator className="mx-1 my-1" />}
            {items.map((entry) => {
              const item = entry.item
              return (
                <SidebarMenuSubItem key={entry.key} {...presenceProps(entry)}>
                  <NavHideMenu place={{ item: item.path }} label={item.label}>
                    <SidebarMenuSubButton asChild isActive={isActive(item.path)}>
                      <Link to={item.path} aria-current={current(item.path)}>
                        <item.icon />
                        <span className="truncate">{item.label}</span>
                        <NavCount type={item.countOf} />
                      </Link>
                    </SidebarMenuSubButton>
                  </NavHideMenu>
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}
