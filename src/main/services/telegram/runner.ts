/**
 * Starts and stops of the poll loop, one after another. A new loop begins only once the old one has finished the
 * message in hand (stopping aborts its request and downloads): two loops never handle the same update, and an old
 * loop never writes its offset after the next one has read it.
 */
import type { TelegramPoller } from './poller'

export class PollRunner {
  private poller: TelegramPoller | null = null
  private queue: Promise<void> = Promise.resolve()

  /** `create` — a fresh loop for the current token and settings; null — nothing to poll now. */
  constructor(private readonly create: () => TelegramPoller | null) {}

  /** The loop that is running now (a stopped one's late state reports are ignored by comparing with it). */
  current(): TelegramPoller | null {
    return this.poller
  }

  /** A message from the chat is being handled now. */
  get busy(): boolean {
    return this.poller?.handling ?? false
  }

  private serial(step: () => Promise<void>): Promise<void> {
    const next = this.queue.then(step, step)
    this.queue = next.catch(() => undefined)
    return next
  }

  /** Stops the current loop (waiting for it) and starts a new one, if there is anything to poll. */
  restart(): Promise<void> {
    return this.serial(async () => {
      await this.halt(Infinity)
      const poller = this.create()
      this.poller = poller
      poller?.start()
    })
  }

  /** Waits at most `waitMs` for the message in hand (quitting must not hang on a slow network). */
  stop(waitMs = Infinity): Promise<void> {
    return this.serial(() => this.halt(waitMs))
  }

  private async halt(waitMs: number): Promise<void> {
    const old = this.poller
    this.poller = null
    if (!old) return
    old.stop()
    const timeout = new Promise<void>((resolve) => {
      if (Number.isFinite(waitMs)) setTimeout(resolve, waitMs).unref?.()
    })
    await Promise.race([old.idle(), timeout])
  }

  /** Every start / stop asked so far is done and the current loop has ended (tests). */
  async idle(): Promise<void> {
    await this.queue
    await this.poller?.idle()
  }
}
