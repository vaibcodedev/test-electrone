import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'settings',
  routes: [
    {
      path: 'settings',
      page: () => import('./views/settings-page').then((m) => m.SettingsPage),
      handle: {
        skeleton: 'form',
        header: { actions: 0 },
        // Cards in a column of 896 px (max-w-4xl).
        blocks: [146, 190, 787].map((height) => [
          { span: 896, height },
          { span: 229, height: 0 }
        ])
      }
    }
  ],
  overlays: [
    {
      // Always mounted (lazily, after the start): it asks main whether a backup from another computer was just restored.
      id: 'restore-secrets',
      load: () =>
        import('./components/restore-secrets-dialog').then((m) => ({
          default: m.RestoreSecretsDialog
        }))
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
    },
    {
      // Viewing Vault on the phone (an encrypted copy in the person's Cloudflare): next to the bot from the phone.
      id: 'phone',
      order: 23,
      load: () => import('./components/phone-section').then((m) => ({ default: m.PhoneSection }))
    }
  ]
})
