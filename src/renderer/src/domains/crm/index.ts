import { defineDomain } from '@/registry/types'
import { SKELETON } from './model/skeleton'

export const manifest = defineDomain({
  id: 'crm',
  routes: [
    {
      path: 'clients',
      page: () => import('./views').then((m) => m.ClientsPage),
      handle: { skeleton: 'grid', ...SKELETON }
    },
    {
      path: 'clients/:id',
      page: () => import('./views').then((m) => m.ClientPage),
      handle: {
        skeleton: 'detail',
        // The client's header, the four tiles, «Проєкти» with a project, «Доступи».
        blocks: [
          [{ span: 1, height: 80 }],
          [{ span: 1, height: 118, space: 23 }],
          [{ span: 1, height: 22, space: 32 }],
          [{ span: 1, height: 142, space: 14 }],
          [{ span: 1, height: 22, space: 41 }]
        ]
      },
      keyedById: true
    },
    {
      path: 'projects/:id',
      page: () => import('./views').then((m) => m.ProjectPage),
      handle: {
        skeleton: 'detail',
        // Title, the status row, the money card, «Етапи оплати» with its table, «Облік часу».
        blocks: [
          [{ span: 1, height: 31 }],
          [{ span: 1, height: 36, space: 12 }],
          [{ span: 1, height: 127, space: 24 }],
          [{ span: 1, height: 24, space: 32 }],
          [{ span: 1, height: 155, space: 10 }],
          [{ span: 1, height: 22, space: 40 }]
        ]
      },
      keyedById: true
    }
  ]
})
