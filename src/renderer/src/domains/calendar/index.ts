import { defineDomain } from '@/registry/types'
import { calendarItemMenu } from './model/menu'

export const manifest = defineDomain({
  id: 'calendar',
  routes: [
    {
      path: 'calendar',
      page: () => import('./views').then((m) => m.CalendarPage),
      handle: { skeleton: 'calendar' }
    }
  ],
  provides: { 'calendar.itemMenu': calendarItemMenu }
})
