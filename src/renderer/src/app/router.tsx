import { lazy, type ReactElement } from 'react'
import { createHashRouter, type RouteObject } from 'react-router'
import { AppShell } from '@/components/layouts/app-shell'
import { QuickAddWindow } from '@/domains/quick-add/views/quick-add-window'
import { DashboardPage } from '@/domains/dashboard/views/dashboard-page'
import { NotFoundPage } from '@/components/common/feedback/not-found-page'
import { RouteError } from '@/components/common/feedback/route-error'
import { allRoutes } from '@/registry'
import type { DomainRoute, RouteHandle } from '@/registry/types'
import { KeyedById } from './keyed-by-id'

/** A domain route as a router entry: its page is a lazy chunk (one per domain `views`). */
function toRoute(r: DomainRoute): RouteObject {
  const Page = lazy(async () => ({ default: await r.page() }))
  const element: ReactElement = r.keyedById ? (
    <KeyedById>
      <Page />
    </KeyedById>
  ) : (
    <Page />
  )
  return { path: r.path, element, handle: r.handle }
}

/** Built once: `lazy()` must not be recreated, or every render would remount the page. */
const DOMAIN_ROUTES = allRoutes().map(toRoute)

const DASHBOARD: RouteHandle = { skeleton: 'dashboard' }
const NOT_FOUND: RouteHandle = { skeleton: 'list' }

export const router = createHashRouter([
  { path: '/quick-add', element: <QuickAddWindow />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage />, handle: DASHBOARD },
          // Every domain's routes come from its manifest (domains/<d>/index.ts) through the registry.
          ...DOMAIN_ROUTES,
          // Old or mistyped links stay inside the shell (sidebar, draggable title bar) instead of the error screen.
          { path: '*', element: <NotFoundPage />, handle: NOT_FOUND }
        ]
      }
    ]
  }
])
