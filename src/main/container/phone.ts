import { join } from 'node:path'
import { app, net } from 'electron'
import { showNotification } from '../core/notify'
import { PhoneService } from '../services/phone'
import { InboxLedger } from '../services/phone/inbox/ledger'
import { folderBundle } from '../services/phone/cloudflare/bundle'
import { CLOUDFLARE_API, type CloudflareFetch } from '../services/phone/cloudflare/client'
import { FakeCloudflare } from '../services/phone/cloudflare/fake'
import { fakePhoneFetch } from '../services/phone/fake-transport'
import type { Container } from './index'

/** A request to the Worker never hangs for longer than this. */
const TIMEOUT_MS = 60_000

/** Electron's net, to the Cloudflare API only (the deployer never asks for another host), never following a redirect. */
const cloudflareNet: CloudflareFetch = (url, init) => {
  if (!url.startsWith(`${CLOUDFLARE_API}/`))
    return Promise.reject(new Error('not the cloudflare api'))
  return net.fetch(url, {
    method: init.method,
    headers: init.headers,
    body: init.body,
    redirect: 'error',
    signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS)
  })
}

/** What Vault uploads to Cloudflare: resources/phone when installed, out/phone after `npm run build` in development. */
const bundleDir = (): string =>
  app.isPackaged ? join(process.resourcesPath, 'phone') : join(app.getAppPath(), 'out', 'phone')

/**
 * «Телефон» for this process. «Тестовий режим» — off (its test data never leaves the computer). Automated runs of an
 * unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META) — a pretend Worker and a pretend Cloudflare. Otherwise
 * Electron's net. The dev build has its own config (its own install id and keys), so it never publishes as the
 * installed Vault: set up on the same storage, it shows «інша копія Vault» instead of overwriting.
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
            net.fetch(url, {
              ...init,
              // The owner key goes in a header: a redirect must not carry it anywhere else.
              redirect: 'error',
              signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS)
            })
        : fakePhoneFetch,
    cloudflare: mode === 'live' ? cloudflareNet : new FakeCloudflare(null).fetch,
    bundle: folderBundle(bundleDir()),
    mode,
    // After an update of Vault the storage updates itself; automated runs — only when they ask (the fake Cloudflare).
    autoUpdate:
      mode === 'live' || (mode === 'quiet' && process.env.VAULT_FAKE_PHONE_UPDATE === '1'),
    sources: () => c.api,
    appVersion: app.getVersion(),
    // Changes made through this one connection since it opened: equal — nothing to build.
    fingerprint: () =>
      String((c.db.sqlite.prepare('SELECT total_changes() AS n').get() as { n: number }).n),
    copySecret: (text) => c.secretClipboard.copy(text, 60),
    inbox: {
      ledger: new InboxLedger(c.db),
      api: () => c.api,
      changed: (types) => c.bus.dataChanged(types),
      // No titles or sums: finance records come this way too. Changes, marks and time count as well as new records.
      arrived: (count) =>
        showNotification({ title: 'Vault', body: `З телефона надійшло змін: ${count}` })
    },
    emit: (status) => c.bus.emit('phone:status', status)
  })
  c.bus.onDataChanged(() => phone.changed())
  return phone
}
