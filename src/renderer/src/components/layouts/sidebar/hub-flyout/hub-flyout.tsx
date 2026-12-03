import { useRef, useState, type ReactElement } from 'react'
import { Link } from 'react-router'
import { Archive, Plus } from 'lucide-react'
import { useUi } from '@/stores/ui-store'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NavHideMenu } from '../nav-hide-menu'
import { NavCount } from '../nav-count'
import { useHubNav } from '../use-hub-nav'
import { platformPath, type HubProps } from '../hub-model'

/**
 * Folded sidebar: the hub is an icon; click, Enter, Space or ↓ opens its sections in a menu to the right
 * (shadcn sidebar-07). Radix lets the tooltip's slot props override the menu trigger's `data-state`, so
 * «menu open» is styled and tested by `aria-expanded`, never by `data-state` of this button.
 */
export function HubFlyout({ hub, pathname }: HubProps): ReactElement {
  const setPlatformDialog = useUi((s) => s.setPlatformDialogOpen)
  const { activeHub, atOverview, current, platforms, archivedCount } = useHubNav(hub, pathname)
  const [menu, setMenu] = useState(false)
  const [tip, setTip] = useState(false)
  // Focus coming back from the menu must not pop the tooltip up over the button.
  const muteTip = useRef(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const hasHead = !!hub.overview || !!hub.platforms

  return (
    <SidebarMenuItem>
      {/* Not modal: «Додати платформу» opens a dialog right from the menu, and a modal menu closing under it
          could leave <body> with pointer-events: none. */}
      {/* Opening the menu drops the tooltip: Enter on the trigger is preventDefault-ed, so the tooltip that
          focus opened never gets its close and would pop back once the menu closes. */}
      <DropdownMenu
        open={menu}
        onOpenChange={(o) => {
          setMenu(o)
          if (o) setTip(false)
        }}
        modal={false}
      >
        <Tooltip open={tip && !menu} onOpenChange={(o) => setTip(o && !muteTip.current)}>
          <TooltipTrigger asChild>
            <NavHideMenu place={{ hub: hub.id }} label={hub.title}>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  ref={triggerRef}
                  isActive={activeHub}
                  data-nav-hub={hub.id}
                  className="font-medium aria-expanded:bg-sidebar-accent"
                >
                  <hub.icon className={activeHub ? 'text-current' : 'text-muted-foreground'} />
                  <span>{hub.title}</span>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
            </NavHideMenu>
          </TooltipTrigger>
          <TooltipContent side="right">{hub.title}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          side="right"
          align="start"
          sideOffset={14}
          collisionPadding={8}
          className="w-64"
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            setTip(false)
            muteTip.current = true
            triggerRef.current?.focus()
            muteTip.current = false
          }}
        >
          <DropdownMenuLabel className="text-caption font-semibold text-foreground">
            {hub.title}
          </DropdownMenuLabel>
          {hub.overview && (
            <DropdownMenuItem asChild>
              <Link to={hub.overview} aria-current={atOverview ? 'page' : undefined}>
                <hub.icon />
                Огляд
              </Link>
            </DropdownMenuItem>
          )}
          {hub.platforms &&
            platforms.map((p) => {
              const path = platformPath(p.id)
              return (
                <DropdownMenuItem key={p.id} asChild>
                  <Link to={path} aria-current={current(path)}>
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: p.color ?? 'var(--muted-foreground)' }}
                    />
                    <span className="truncate" title={p.name}>
                      {p.name}
                    </span>
                  </Link>
                </DropdownMenuItem>
              )
            })}
          {hub.platforms && (
            <DropdownMenuItem
              className="text-muted-foreground"
              onSelect={() => setPlatformDialog(true)}
            >
              <Plus />
              Додати платформу
            </DropdownMenuItem>
          )}
          {hub.platforms && archivedCount > 0 && (
            <DropdownMenuItem asChild className="text-muted-foreground">
              <Link to="/freelance#archived">
                <Archive />
                <span className="truncate">Архів</span>
                <span className="ml-auto text-meta tabular-nums">{archivedCount}</span>
              </Link>
            </DropdownMenuItem>
          )}
          {hasHead && <DropdownMenuSeparator />}
          {hub.items.map((item) => (
            <DropdownMenuItem key={item.path} asChild>
              <Link to={item.path} aria-current={current(item.path)}>
                <item.icon />
                <span className="truncate">{item.label}</span>
                <NavCount type={item.countOf} />
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}
