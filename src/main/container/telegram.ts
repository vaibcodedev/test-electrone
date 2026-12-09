import { app, net } from 'electron'
import { TelegramService } from '../services/telegram'
import { netTransport } from '../services/telegram/net-transport'
import { fakeTelegramTransport } from '../services/telegram/fake-transport'
import type { Container } from './index'

/**
 * «Telegram» for this process. «Тестовий режим» — off (the test data never talks to the bot). Automated runs of an
 * unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META) — a pretend Telegram and no polling: not a single real
 * request. Otherwise Electron's net to api.telegram.org.
 */
export function createTelegram(c: Container): TelegramService {
  const automated =
    !app.isPackaged &&
    (process.env.VAULT_NO_NOTIFY === '1' || process.env.VAULT_FAKE_LINK_META === '1')
  const mode = c.profile.kind !== 'main' ? 'off' : automated ? 'quiet' : 'live'
  return new TelegramService({
    store: c.config,
    secrets: c.secrets,
    transport:
      mode === 'live' ? netTransport((url, init) => net.fetch(url, init)) : fakeTelegramTransport,
    api: () => c.api,
    mode,
    changed: (types) => c.bus.dataChanged(types),
    emit: (status) => c.bus.emit('telegram:status', status)
  })
}
