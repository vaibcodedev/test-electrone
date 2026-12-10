import { app, net } from 'electron'
import { PhoneService } from '../services/phone'
import { fakePhoneFetch } from '../services/phone/fake-transport'
import type { Container } from './index'

/** A request to the Worker never hangs for longer than this. */
const TIMEOUT_MS = 60_000

/**
 * «Телефон» for this process. «Тестовий режим» — off (its test data never leaves the computer). Automated runs of an
 * unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META) — a pretend Worker. Otherwise Electron's net. The dev
 * build has its own config (its own install id and keys), so it never publishes as the installed Vault: pasting the
 * same setup code into both shows «інша копія Vault» instead of overwriting.
 */
export function createPhone(c: Container): PhoneService {
  const automated =
    !app.isPackaged &&
    (process.env.VAULT_NO_NOTIFY === '1' || process.env.VAULT_FAKE_LINK_META === '1')
  const mode = c.profile.kind !== 'main' ? 'off' : automated ? 'quiet' : 'live'
  const phone = new PhoneService({
    store: c.config,
    cipher: c.secrets,
    fetch:
      mode === 'live'
        ? (url, init) =>
            net.fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS) })
        : fakePhoneFetch,
    mode,
    sources: () => c.api,
    appVersion: app.getVersion(),
    // Changes made through this one connection since it opened: equal — nothing to build.
    fingerprint: () =>
      String((c.db.sqlite.prepare('SELECT total_changes() AS n').get() as { n: number }).n),
    copySecret: (text) => c.secretClipboard.copy(text, 60),
    emit: (status) => c.bus.emit('phone:status', status)
  })
  c.bus.onDataChanged(() => phone.changed())
  return phone
}
