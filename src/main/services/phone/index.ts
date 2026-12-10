/**
 * «Телефон»: publishes an end-to-end encrypted snapshot of the chosen sections to the person's own Cloudflare Worker
 * (when — scheduler.ts; how — publish-once.ts; state — publisher.ts). `mode`: `live` — Electron's net; `quiet` —
 * automated runs, a pretend Worker; `off` — «Тестовий режим». One operation at a time (`serial`): a publish never
 * meets a half-rotated key.
 */
import type { PhoneApi } from '@shared/api'
import { decodeSetupCode } from '@shared/domain/phone/pairing'
import {
  phoneEnabledSchema,
  phoneForgetSchema,
  phoneSectionsSchema,
  phoneSetupSchema,
  type PhonePairing,
  type PhoneStatus
} from '@shared/domain/phone/status'
import { NO_PHONE } from '../../core/config-shape'
import { log } from '../../core/logger'
import { UserError } from '../../core/util'
import { phoneApi } from './api'
import { CONFLICT, describeFailure, logLine } from './errors'
import { RETRY_MS } from './scheduler'
import { wipeAt, writerFor } from './publish-once'
import { PhonePublisher } from './publisher'
import {
  BAD_CODE,
  checkSetup,
  FORGET_NOT_WIPED,
  newInstallId,
  OLD_NOT_WIPED,
  pairingCode
} from './setup'

export type { PhoneStore } from './publish-once'
export type { PhoneDeps } from './publisher'
export { UNAVAILABLE_IN_SANDBOX } from './setup'

export class PhoneService extends PhonePublisher {
  async connect(input: unknown): Promise<PhoneStatus> {
    this.ensureAvailable()
    const setup = decodeSetupCode(phoneSetupSchema.parse(input).code)
    if (!setup) throw new UserError(BAD_CODE)
    return this.serial(async () => {
      this.keys.assertKeychain()
      const installId = this.store.phone.installId ?? newInstallId()
      // Kept even when the code is refused: the Worker may have recorded it as the writer.
      this.store.updatePhone({ installId })
      const { conflict } = await checkSetup(this.deps.fetch, setup, installId)
      const old = this.store.phone.url
      const sameUrl = old === setup.url
      // The old Worker would keep serving the last snapshot to the old phone: wiped first, or nothing changes.
      const oldKeys = this.keys.get()
      if (old && !sameUrl && oldKeys) {
        const target = { url: old, owner: oldKeys.owner, installId }
        if ((await wipeAt(this.deps.fetch, target, this.warn)) === 'failed')
          throw new UserError(OLD_NOT_WIPED)
      }
      this.keys.setOwner(setup.owner)
      // Another address: the old phone must not read the new one with the old keys.
      if (sameUrl) this.keys.ensure()
      else this.keys.rotate()
      this.store.updatePhone({
        url: setup.url,
        installId,
        enabled: true,
        readerSent: false,
        wipePending: false,
        lastHash: null
      })
      this.conflict = conflict
      this.setState(conflict ? 'error' : 'idle', conflict ? CONFLICT : null)
      if (!conflict) this.when.soon()
      return this.status()
    })
  }

  async setEnabled(input: unknown): Promise<PhoneStatus> {
    const { enabled } = phoneEnabledSchema.parse(input)
    if (enabled) this.configured()
    this.store.updatePhone({ enabled })
    if (enabled) {
      this.setState('idle', null)
      this.when.soon()
    } else {
      this.when.cancel()
      this.when.taken()
      this.setState('off', null)
    }
    return this.status()
  }

  async setSections(input: unknown): Promise<PhoneStatus> {
    this.ensureAvailable()
    const { sections } = phoneSectionsSchema.parse(input)
    this.store.updatePhone({ sections })
    this.changed()
    this.deps.emit(this.status())
    return this.status()
  }

  async publishNow(): Promise<PhoneStatus> {
    this.configured()
    if (!this.store.phone.enabled) throw new UserError('Спершу увімкніть публікацію')
    await this.serial(() => this.run(true))
    return this.status()
  }

  async takeover(): Promise<PhoneStatus> {
    this.configured()
    return this.serial(async () => {
      const { keys } = this.configured()
      try {
        await writerFor(this.deps.fetch, this.store.phone, keys.owner).claim(true)
      } catch (e) {
        log.warn('[phone] takeover', logLine(e))
        throw new UserError(describeFailure(e).message)
      }
      this.store.updatePhone({ readerSent: false, lastHash: null })
      this.conflict = false
      this.setState('idle', null)
      this.when.soon()
      return this.status()
    })
  }

  /** The pairing code (QR / text) for the phone: the address, the read token and the data key. */
  async pairing(): Promise<PhonePairing> {
    const { url, keys } = this.configured()
    return { code: pairingCode(url, keys) }
  }

  /** The pairing code to the clipboard, cleared after 60 s if it is still there (it never passes the renderer). */
  async copyPairing(): Promise<void> {
    const { code } = await this.pairing()
    if (!this.deps.copySecret) throw new UserError('Копіювання тут недоступне')
    await this.deps.copySecret(code)
  }

  private stopped(): PhoneStatus {
    this.conflict = false
    this.when.taken()
    this.setState('off', null)
    return this.status()
  }

  /**
   * «Від’єднати телефон»: the cloud copy is wiped, the read token and the data key are new, publishing stops. Offline,
   * the owner key stays and the wipe is retried by itself (`wipePending`), publishing on or off.
   */
  async disconnect(): Promise<PhoneStatus> {
    const { keys } = this.configured()
    return this.serial(async () => {
      this.when.cancel()
      const result = await this.wipeSaved(keys)
      this.keys.rotate()
      this.store.updatePhone({
        enabled: false,
        readerSent: false,
        lastHash: null,
        lastPublishedAt: null,
        lastSize: null
      })
      const status = this.stopped()
      if (result === 'failed') this.when.at(RETRY_MS)
      return status
    })
  }

  /**
   * «Забути сховище»: the cloud copy is wiped, then every key and the address are forgotten. When the wipe fails, nothing
   * is forgotten (the owner key is what wipes it later) — unless `force`, which the card asks for separately.
   */
  async forget(input?: unknown): Promise<PhoneStatus> {
    this.ensureAvailable()
    const { force } = phoneForgetSchema.parse(input)
    return this.serial(async () => {
      this.when.cancel()
      const keys = this.keys.get()
      if (keys && (await this.wipeSaved(keys)) === 'failed' && !force) {
        this.when.at(RETRY_MS)
        this.setState('error', FORGET_NOT_WIPED)
        throw new UserError(FORGET_NOT_WIPED)
      }
      this.keys.clear()
      this.store.updatePhone({ ...NO_PHONE, installId: this.store.phone.installId })
      return this.stopped()
    })
  }

  api(): PhoneApi {
    return phoneApi(this)
  }
}
