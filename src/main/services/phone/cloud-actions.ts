/**
 * «Телефон» on the person's own Cloudflare, from Settings: «Налаштувати» (token → account → D1 → Worker with the phone
 * app → connected), «Оновити сховище» (a newer Worker or phone app shipped with Vault) and «Видалити сховище». The
 * steps — cloudflare/deploy.ts; here: the token, the keys, the state and the connection.
 *
 * The Cloudflare token is kept encrypted (secret-box, `enc:` only): the phone app changes with Vault releases, and asking
 * for a new token on every update would push people to keep it in a plain file. A token Cloudflare refuses is
 * forgotten at once. It never goes back to the renderer, the log or an error.
 */
import {
  phoneCloudSetupSchema,
  phoneCloudTokenSchema,
  type PhoneCloudAuto,
  type PhoneCloudResult
} from '@shared/domain/phone/cloud'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { isNewer } from '@shared/domain/whats-new/version'
import type { PhoneCloudConfig } from '../../core/config-shape'
import { log } from '../../core/logger'
import { UserError } from '../../core/util'
import type { PhoneBundle } from './cloudflare/bundle'
import { CloudflareClient } from './cloudflare/client'
import {
  chooseAccount,
  deploy,
  removeCloud,
  type DeployContext,
  type DeployOptions
} from './cloudflare/deploy'
import {
  autoFailure,
  cloudflareLogLine,
  cloudflareMessage,
  NEED_TOKEN,
  NOT_BUILT,
  NOT_MANAGED,
  TOKEN_REFUSED,
  tokenRefused
} from './cloudflare/errors'
import { wipeAt } from './publish-once'
import { PhonePublisher } from './publisher'
import { newInstallId, OLD_NOT_WIPED, type PhoneTarget } from './setup'
import { NO_PHONE } from '../../core/config-shape'

/** The automatic update a little after the start (not in the busy first seconds); again after a failure to connect. */
const AUTO_START_MS = 20_000
const AUTO_RETRY_MS = 10 * 60_000

export class PhoneCloudActions extends PhonePublisher {
  private autoTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * «Налаштувати»: with a new token (or the saved one, to continue or after choosing the account). The token sees
   * several accounts and none is chosen — `accounts` to ask from, nothing else done.
   */
  async setupCloud(input?: unknown): Promise<PhoneCloudResult> {
    this.ensureAvailable()
    const { token, accountId } = phoneCloudSetupSchema.parse(input)
    this.ensureBundled()
    return this.serial(() =>
      this.inCloud(token, async (ctx) => {
        const choice = await chooseAccount(ctx, accountId)
        // The token has proved itself: kept for «Продовжити», updates and deleting.
        if (token) this.keys.setCloudToken(token)
        if ('choices' in choice) return { accounts: choice.choices }
        const bundle = await this.bundle()
        const owner = this.keys.nextOwner()
        const { record, url } = await deploy(ctx, choice.account, bundle, owner)
        ctx.step('connect')
        // Ready only once connected: a switch that failed (the old copy not wiped) leaves it «partial».
        await this.attach({ url, owner })
        this.store.updatePhone({ cloud: this.deployed(record, bundle) })
        this.keys.clearNextOwner()
        return { accounts: null }
      })
    )
  }

  /**
   * «Оновити сховище»: the Worker and the phone app of this Vault; the keys and the data stay. The account's
   * workers.dev subdomain renamed in the dashboard: the same Worker answers at the new address, which Vault takes
   * (the phone needs the new code — the card shows it).
   */
  async updateCloud(input?: unknown): Promise<PhoneStatus> {
    this.ensureAvailable()
    const { token } = phoneCloudTokenSchema.parse(input)
    return this.redeploy(token, { create: true })
  }

  /** The Worker and the phone app of this Vault to the storage Vault created; `create: false` — nothing new is made. */
  private redeploy(token: string | undefined, opts: DeployOptions): Promise<PhoneStatus> {
    this.ensureBundled()
    return this.serial(() =>
      this.inCloud(token, async (ctx) => {
        const rec = this.store.phone.cloud
        const { keys } = this.configured()
        if (!rec || !this.cloudAttached()) throw new UserError(NOT_MANAGED)
        if (token) this.keys.setCloudToken(token)
        const bundle = await this.bundle()
        const { record, url } = await deploy(ctx, rec.accountId, bundle, keys.owner, opts)
        if (url !== this.store.phone.url) this.store.updatePhone({ url, readerSent: false })
        this.store.updatePhone({ cloud: this.deployed(record, bundle) })
        // «Оновити сховище» by hand after the automatic one failed: that one is finished too.
        if (this.auto.state !== 'idle') this.auto = { state: 'done', reason: null }
        this.when.soon()
        return this.status()
      })
    )
  }

  /**
   * After an update of Vault: the storage Vault created takes this Vault's Worker and phone app by itself, with the
   * saved token, a little after the start. No network or a busy Cloudflare — tried again later; what only the person
   * can fix (no token, a refused one, a missing permission, a part deleted in the dashboard) stays `failed` with the
   * reason, and «Оновити сховище» in the card is the way. Nothing new is ever created in Cloudflare by it.
   */
  async autoUpdateCloud(): Promise<void> {
    if (!this.deps.autoUpdate || this.deps.mode === 'off') return
    if (!this.autoUpdateDue() || this.auto.state === 'running') return
    if (!this.keys.hasCloudToken()) return this.setAuto({ state: 'failed', reason: 'token' })
    this.setAuto({ state: 'running', reason: null })
    try {
      await this.redeploy(undefined, { create: false })
      log.info('[phone] storage updated by itself')
      this.setAuto({ state: 'done', reason: null })
    } catch (e) {
      const reason = autoFailure(e)
      if (reason === 'retry') {
        this.setAuto({ state: 'retry', reason: null })
        this.scheduleAutoUpdate(AUTO_RETRY_MS)
      } else this.setAuto({ state: 'failed', reason })
    }
  }

  /** Another bundle, shipped by a newer Vault than the one that deployed it: a downgrade waits for the button. */
  private autoUpdateDue(): boolean {
    const by = this.store.phone.cloud?.appVersion
    return this.cloudStatus().updateAvailable && (!by || isNewer(this.deps.appVersion, by))
  }

  private deployed(record: PhoneCloudConfig, bundle: PhoneBundle): PhoneCloudConfig {
    return { ...record, version: bundle.version, appVersion: this.deps.appVersion }
  }

  private setAuto(auto: PhoneCloudAuto): void {
    this.auto = auto
    this.deps.emit(this.status())
  }

  private scheduleAutoUpdate(delay: number): void {
    if (!this.deps.autoUpdate || this.autoTimer) return
    this.autoTimer = setTimeout(() => {
      this.autoTimer = null
      void this.autoUpdateCloud()
    }, delay)
    this.autoTimer.unref?.()
  }

  override start(): void {
    super.start()
    if (this.deps.autoUpdate && this.autoUpdateDue()) this.scheduleAutoUpdate(AUTO_START_MS)
  }

  override stop(): void {
    super.stop()
    if (this.autoTimer) clearTimeout(this.autoTimer)
    this.autoTimer = null
  }

  /**
   * «Видалити сховище» / «Скасувати й прибрати»: the Worker and the database Vault created are deleted from Cloudflare
   * (the copy goes with them). The storage Vault publishes to — then everything is forgotten; one not in use (half-way,
   * forgotten, a switch from another storage that failed) — only it: the storage Vault does publish to stays as it is.
   */
  async removeCloud(input?: unknown): Promise<PhoneStatus> {
    this.ensureAvailable()
    const { token } = phoneCloudTokenSchema.parse(input)
    return this.serial(() =>
      this.inCloud(token, async (ctx) => {
        const rec = this.store.phone.cloud
        if (!rec) throw new UserError(NOT_MANAGED)
        if (token) this.keys.setCloudToken(token)
        const inUse = this.cloudAttached()
        await removeCloud(ctx, rec)
        if (inUse) {
          this.when.cancel()
          this.keys.clear()
          this.store.updatePhone({ ...NO_PHONE, installId: this.store.phone.installId })
          this.conflict = false
          this.when.taken()
          this.setState('off', null)
        } else {
          this.keys.clearNextOwner()
          this.keys.setCloudToken(null)
        }
        return this.status()
      })
    )
  }

  /**
   * «Забути токен» / «Забути без видалення»: the Cloudflare token is forgotten and — unless Vault publishes to it — the
   * record of what Vault created. Nothing in Cloudflare is touched: a Worker and a database left there are deleted in
   * its dashboard. Never asks the network.
   */
  async forgetCloud(): Promise<PhoneStatus> {
    this.ensureAvailable()
    return this.serial(async () => {
      this.keys.setCloudToken(null)
      if (!this.cloudAttached()) {
        this.store.updatePhone({ cloud: null })
        this.keys.clearNextOwner()
      }
      this.deps.emit(this.status())
      return this.status()
    })
  }

  /**
   * Publishing goes to `target` from now on. Another address than before: the copy there is wiped first (or nothing
   * changes) and the phone needs a new code. A fresh Worker is not asked anything here: the first publish claims it,
   * and an address that is not live yet is retried by itself.
   */
  protected async attach(target: PhoneTarget): Promise<void> {
    this.keys.assertKeychain()
    const installId = this.store.phone.installId ?? newInstallId()
    this.store.updatePhone({ installId })
    const old = this.store.phone.url
    const sameUrl = old === target.url
    const oldKeys = this.keys.get()
    if (old && !sameUrl && oldKeys) {
      if (!(await this.drainBeforeWipe(oldKeys))) throw new UserError(OLD_NOT_WIPED)
      const at = { url: old, owner: oldKeys.owner, installId }
      if ((await wipeAt(this.deps.fetch, at, this.warn)) === 'failed')
        throw new UserError(OLD_NOT_WIPED)
    }
    this.keys.setOwner(target.owner)
    // Another address: the old phone must not read the new one with the old keys.
    if (sameUrl) this.keys.ensure()
    else this.keys.rotate()
    this.store.updatePhone({
      url: target.url,
      installId,
      enabled: true,
      readerSent: false,
      wipePending: false,
      lastHash: null
    })
    this.conflict = false
    this.setState('idle', null)
    this.when.soon()
  }

  private ensureBundled(): void {
    if (!this.deps.bundle.version()) throw new UserError(NOT_BUILT)
  }

  private async bundle(): Promise<PhoneBundle> {
    try {
      return await this.deps.bundle.load()
    } catch (e) {
      log.warn('[phone] bundle', e instanceof Error ? e.message : String(e))
      throw new UserError(NOT_BUILT)
    }
  }

  /** Runs Cloudflare steps with the token given (or saved), showing each step; failures in plain words. */
  private async inCloud<T>(
    token: string | undefined,
    fn: (ctx: DeployContext) => Promise<T>
  ): Promise<T> {
    this.keys.assertKeychain()
    const t = token ?? this.keys.cloudToken()
    if (!t) throw new UserError(NEED_TOKEN)
    const ctx: DeployContext = {
      client: new CloudflareClient(this.deps.cloudflare, t),
      record: () => this.store.phone.cloud,
      save: (cloud) => this.store.updatePhone({ cloud }),
      step: (step) => {
        this.cloudStep = step
        this.deps.emit(this.status())
      }
    }
    try {
      return await fn(ctx)
    } catch (e) {
      if (e instanceof UserError) throw e
      log.warn(`[phone] cloudflare ${this.cloudStep ?? ''}`.trim(), cloudflareLogLine(e))
      if (tokenRefused(e)) {
        // Forgotten when it is the saved one; a new token refused before it was saved leaves that alone.
        if (this.keys.cloudToken() === t) this.keys.setCloudToken(null)
        throw new UserError(TOKEN_REFUSED)
      }
      throw new UserError(cloudflareMessage(e))
    } finally {
      this.cloudStep = null
      this.deps.emit(this.status())
    }
  }
}
