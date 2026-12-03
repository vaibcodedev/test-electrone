import { powerMonitor } from 'electron'
import type { PendingIdle } from '@shared/domain/time'

/** Where «away» comes from: Electron's powerMonitor in the app, a fake in tests. */
export interface IdleSource {
  /** Seconds since the last mouse or keyboard input. */
  idleSeconds(): number
  /** The screen locks or the computer goes to sleep. Returns unsubscribe. */
  onAway(cb: () => void): () => void
  /** Unlocked or woken up. Returns unsubscribe. */
  onBack(cb: () => void): () => void
}

/** What the watch needs from the timer. */
export interface IdleTimer {
  isRunning(): boolean
  /** «Налаштування → Таймер»: away this long is asked about; null — never (read on every poll). */
  idleThresholdMs(): number | null
  reportIdle(since: number, until: number, reason: PendingIdle['reason']): void
  onChange(cb: () => void): () => void
}

/** Electron 44 powerMonitor (only after app ready): getSystemIdleTime() in seconds; lock-screen / suspend and
 * unlock-screen / resume. */
export function powerMonitorSource(): IdleSource {
  return {
    idleSeconds: () => powerMonitor.getSystemIdleTime(),
    onAway: (cb) => {
      powerMonitor.on('lock-screen', cb)
      powerMonitor.on('suspend', cb)
      return () => {
        powerMonitor.off('lock-screen', cb)
        powerMonitor.off('suspend', cb)
      }
    },
    onBack: (cb) => {
      powerMonitor.on('unlock-screen', cb)
      powerMonitor.on('resume', cb)
      return () => {
        powerMonitor.off('unlock-screen', cb)
        powerMonitor.off('resume', cb)
      }
    }
  }
}

/**
 * Notices that the person was away while the timer ran: no input for the idle threshold, a locked screen or sleep.
 * Polls every 30 s only while a timer runs; on the return the timer gets [since, until] and asks the question.
 */
export class IdleWatch {
  private since: number | null = null
  private poll: NodeJS.Timeout | null = null
  private readonly offs: (() => void)[] = []

  constructor(
    private readonly source: IdleSource,
    private readonly timer: IdleTimer,
    private readonly opts: { pollMs?: number; now?: () => number } = {}
  ) {}

  private get now(): number {
    return (this.opts.now ?? Date.now)()
  }

  start(): void {
    this.offs.push(
      this.timer.onChange(() => this.follow()),
      this.source.onAway(() => {
        if (this.timer.isRunning() && this.since === null) this.since = this.now
      }),
      // Unlocked / woken: the next input is the return (a poll right away, then every 30 s).
      this.source.onBack(() => this.check())
    )
    this.follow()
  }

  stop(): void {
    this.offs.splice(0).forEach((off) => off())
    this.setPolling(false)
  }

  /** Polling only while a timer runs; a stopped timer forgets an away stretch in progress. */
  private follow(): void {
    const running = this.timer.isRunning()
    if (!running) this.since = null
    this.setPolling(running)
  }

  private setPolling(on: boolean): void {
    if (on && !this.poll) {
      this.poll = setInterval(() => this.check(), this.opts.pollMs ?? 30_000)
      this.poll.unref?.()
    } else if (!on && this.poll) {
      clearInterval(this.poll)
      this.poll = null
    }
  }

  /** One poll: idle long enough marks the start of being away; input again is the return. */
  check(): void {
    if (!this.timer.isRunning()) return
    const threshold = this.timer.idleThresholdMs()
    // Switched off in the settings: an away stretch in progress is forgotten, nothing is asked.
    if (threshold === null) {
      this.since = null
      return
    }
    const idleMs = this.source.idleSeconds() * 1000
    if (idleMs >= threshold) {
      this.since ??= this.now - idleMs
    } else if (this.since !== null) {
      this.back(this.since, threshold)
    }
  }

  /** Input again after `since`: the return is when it resumed (a poll may come up to 30 s later). */
  private back(since: number, threshold: number): void {
    const until = Math.max(since, this.now - this.source.idleSeconds() * 1000)
    this.since = null
    if (until - since >= threshold && this.timer.isRunning())
      this.timer.reportIdle(since, until, 'idle')
  }
}
