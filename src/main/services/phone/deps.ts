/** What «Телефон» is built from (container/phone.ts; fakes in the unit tests). */
import type { PhoneFetch } from '@shared/domain/phone/client'
import type { PhoneStatus } from '@shared/domain/phone/status'
import type { BundleSource } from './cloudflare/bundle'
import type { CloudflareFetch } from './cloudflare/client'
import type { PhoneInboxDeps } from './inbox/runner'
import type { Cipher } from './keys'
import type { PhoneStore } from './publish-once'
import type { PhoneSources } from './sources'

export interface PhoneDeps {
  store: PhoneStore
  cipher: Cipher
  fetch: PhoneFetch
  /** The Cloudflare API (setting the storage up from Vault): Electron's net, or the fake one in automated runs. */
  cloudflare: CloudflareFetch
  /** The phone app and the Worker shipped with this build. */
  bundle: BundleSource
  mode: 'live' | 'quiet' | 'off'
  /** After an update of Vault the storage updates itself (PhoneCloudActions.autoUpdateCloud); absent — off. */
  autoUpdate?: boolean
  /** The app's API (only read methods are used). */
  sources: () => PhoneSources
  appVersion: string
  emit: (status: PhoneStatus) => void
  /** A cheap mark of the base (SQLite `total_changes()`): unchanged, with the same day and sections — nothing is built. */
  fingerprint?: () => string
  /** Adding from the phone (absent — Vault takes nothing from it: unit tests of publishing). */
  inbox?: PhoneInboxDeps
  /** Copies a secret and clears the clipboard later (SecretClipboard). */
  copySecret?: (text: string) => Promise<void>
  now?: () => number
}
