import type { NavHubId } from '@shared/domain/system'
import { HUBS } from '@/app/navigation'

export interface HubTab {
  to: string
  label: string
}

/** The overview page's tab: the hub's own landing page. */
const OVERVIEW_LABEL = 'Огляд'

/** aria-label of a hub's tab row; a hub without its own falls back to «Розділи: <назва>». */
const TABS_LABEL: Partial<Record<NavHubId, string>> = { finance: 'Розділи фінансів' }

/**
 * Tabs of one hub, from the raw menu (HUBS, not the visibility filter: a hidden menu item is still a page of
 * the hub): the overview «Огляд» first, then the items in menu order.
 */
export function hubTabs(hub: NavHubId): HubTab[] {
  const h = HUBS.find((x) => x.id === hub)
  if (!h) return []
  return [
    ...(h.overview ? [{ to: h.overview, label: OVERVIEW_LABEL }] : []),
    ...h.items.map((i) => ({ to: i.path, label: i.label }))
  ]
}

export function hubTabsLabel(hub: NavHubId): string {
  return TABS_LABEL[hub] ?? `Розділи: ${HUBS.find((x) => x.id === hub)?.title ?? hub}`
}
