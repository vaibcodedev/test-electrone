import { defineDomain } from '@/registry/types'
import { ideaMenu } from './model/menu'

export const manifest = defineDomain({
  id: 'ideas',
  routes: [
    {
      path: 'ideas',
      page: () => import('./views').then((m) => m.IdeasPage),
      handle: { skeleton: 'list', filters: { chips: 5, tags: true } }
    }
  ],
  provides: { 'ideas.menu': ideaMenu }
})
