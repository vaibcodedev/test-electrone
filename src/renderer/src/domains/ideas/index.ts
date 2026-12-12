import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'
import { ideaMenu } from './model/menu'

export const manifest = defineDomain({
  id: 'ideas',
  routes: [
    {
      path: 'ideas',
      page: () => import('./views').then((m) => m.IdeasPage),
      handle: { skeleton: 'list', ...SKELETON }
    }
  ],
  provides: { 'ideas.menu': ideaMenu }
})
