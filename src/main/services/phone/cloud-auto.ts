/**
 * «Оновити сховище» run by Vault itself after an update of Vault (cloud-actions.ts does the deploying): a little after
 * the start, with the saved token, never creating anything new in Cloudflare and never putting an older Vault's
 * Worker and phone app over a newer one's.
 */
import type { PhoneCloudAuto, PhoneCloudStatus } from '@shared/domain/phone/cloud'
import { isNewer } from '@shared/domain/whats-new/version'
import { log } from '../../core/logger'
import { autoFailure } from './cloudflare/errors'
import { PhoneCloudActions } from './cloud-actions'

/** The automatic update a little after the start (not in the busy first seconds); again after a failure to connect. */
const AUTO_START_MS = 20_000
const AUTO_RETRY_MS = 10 * 60_000

export class PhoneCloudAutoUpdate extends PhoneCloudActions {
  private autoTimer: ReturnType<typeof setTimeout> | null = null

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
    return this.cloudStatus().updateAvailable && !this.deployedByNewer()
  }

  private deployedByNewer(): boolean {
    const by = this.store.phone.cloud?.appVersion
    return !!by && !isNewer(this.deps.appVersion, by)
  }

  /** An update this Vault will not run by itself is told as such (`newer`), not as one under way. */
  protected override cloudStatus(): PhoneCloudStatus {
    const st = super.cloudStatus()
    if (!st.updateAvailable || st.auto.state !== 'idle' || !this.deployedByNewer()) return st
    return { ...st, auto: { state: 'failed', reason: 'newer' } }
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
}
