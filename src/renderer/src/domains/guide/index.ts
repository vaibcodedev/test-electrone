import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'guide',
  routes: [
    {
      path: 'guide',
      page: () => import('./views').then((m) => m.GuidePage),
      handle: { skeleton: 'form' }
    }
  ],
  overlays: [
    {
      id: 'whats-new',
      load: () =>
        import('./components/whats-new-dialog').then((m) => ({ default: m.WhatsNewDialog })),
      // After an update by itself, or from the plate, the guide, the settings: loaded on the first open.
      mountOn: (ui) => ui.whatsNewOpen
    }
  ]
})
