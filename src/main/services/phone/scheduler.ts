/**
 * When to publish: after changes once things are quiet (QUIET_MS), but never later than MAX_WAIT_MS after the first
 * unpublished change; shortly after the start; every SAFETY_MS as a safety net (writes that send no data:changed).
 * The publish itself skips an unchanged base, so the safety net costs no request.
 */
export const START_DELAY_MS = 15_000
export const QUIET_MS = 30_000
export const MAX_WAIT_MS = 5 * 60_000
export const RETRY_MS = 5 * 60_000
export const SAFETY_MS = 30 * 60_000

export class PublishScheduler {
  /** Changes are waiting for the next publish. */
  dirty = false
  private since: number | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private safety: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly fire: () => void,
    private readonly now: () => number
  ) {}

  /** Runs `fire` in `ms` (the previous wait is dropped). */
  at(ms: number): void {
    this.cancel()
    this.timer = setTimeout(() => {
      this.timer = null
      this.fire()
    }, ms)
    this.timer.unref?.()
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  /** A change: wait for quiet, but not longer than MAX_WAIT_MS in total. */
  changed(): void {
    const at = this.now()
    if (!this.dirty || this.since === null) this.since = at
    this.dirty = true
    const waited = at - this.since
    this.at(waited >= MAX_WAIT_MS ? 0 : Math.min(QUIET_MS, MAX_WAIT_MS - waited))
  }

  /** Publish soon: a fresh setup, switched on, taken over, the start. */
  soon(ms = 1000): void {
    this.dirty = true
    this.since = this.now()
    this.at(ms)
  }

  /** A publish took the changes (or they no longer matter). */
  taken(): void {
    this.dirty = false
    this.since = null
  }

  /** A publish failed: the changes still wait. */
  failed(): void {
    this.dirty = true
    this.since ??= this.now()
  }

  startSafetyNet(tick: () => void): void {
    this.stopSafetyNet()
    this.safety = setInterval(tick, SAFETY_MS)
    this.safety.unref?.()
  }

  stopSafetyNet(): void {
    if (this.safety) clearInterval(this.safety)
    this.safety = null
  }
}
