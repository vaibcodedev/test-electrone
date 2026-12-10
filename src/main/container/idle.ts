import { IdleWatch, powerMonitorSource } from '../system/idle-watch'
import type { TimerService } from '../services/timer/timer-service'

/**
 * The idle question: input / lock / sleep while a timer runs, and the gap of a Vault closed with a timer running
 * (heartbeat once a minute). Automated runs (VAULT_NO_NOTIFY) skip it unless VAULT_IDLE_TEST asks for it.
 * Returns how to stop it.
 */
export function startIdleWatch(timer: TimerService): () => void {
  if (process.env.VAULT_NO_NOTIFY === '1' && process.env.VAULT_IDLE_TEST !== '1')
    return () => undefined
  timer.checkClosedGap()
  timer.beat()
  const heartbeat = setInterval(() => timer.beat(), 60_000)
  const watch = new IdleWatch(powerMonitorSource(), timer)
  watch.start()
  return () => {
    watch.stop()
    clearInterval(heartbeat)
  }
}
