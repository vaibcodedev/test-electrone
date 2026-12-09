import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'settings',
  routes: [
    {
      path: 'settings',
      page: () => import('./views/settings-page').then((m) => m.SettingsPage),
      handle: { skeleton: 'form' }
    }
  ],
  settingsCards: [
    {
      // The app-wide timer has no section of its own: its one setting lives with the app's settings.
      id: 'timer',
      order: 5,
      load: () => import('./components/timer-section').then((m) => ({ default: m.TimerSection }))
    },
    {
      // Links and ideas from the phone: next to the Chrome extension (20), the other way things come in.
      id: 'telegram',
      order: 22,
      load: () =>
        import('./components/telegram-section').then((m) => ({ default: m.TelegramSection }))
    }
  ]
})
