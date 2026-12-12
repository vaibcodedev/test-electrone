import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'guide',
  routes: [
    {
      path: 'guide',
      page: () => import('./views').then((m) => m.GuidePage),
      handle: {
        skeleton: 'form',
        header: { actions: 2 },
        // The contents on the left, the section on the right.
        blocks: [
          [
            { span: 224, height: 737 },
            { span: 861, height: 904 }
          ]
        ]
      }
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
