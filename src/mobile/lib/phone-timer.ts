/**
 * The phone's timer over its storage and outbox (the controller holds the state): «Старт» keeps a start moment,
 * «Стоп» queues the stretch like anything added here. One timer: a start stops the running one first, as on the
 * computer. Two copies of the app open on one phone share the storage: each step reads the timer the storage holds
 * (another copy may have stopped or started it) under a lock, so one copy's timer is never written over the other's.
 */
import { randomBytes, toBase64Url } from '@shared/domain/phone/encoding'
import type { OutboxEntry } from '@shared/domain/phone'
import { timerOp, type PhoneTimer, type TimerTarget } from '../model/timer'
import type { OutboxController } from './outbox-controller'
import { exclusive, type PhoneStorage } from './storage'

export const SHORT_TIMER = 'Таймер ішов менше хвилини — час не записано (як і на комп’ютері)'
export const CLOCK_BACK =
  'Годинник телефона перевели назад, і таймер не можна порахувати — час не записано. Запишіть його вручну на комп’ютері'
export const DISCARDED = 'Таймер зупинено без запису — час не надіслано у Vault'

const TIMER_LOCK = 'vault-phone-timer'

interface Running {
  outbox: OutboxController
  snapshot: Parameters<OutboxController['add']>[1]
}

/**
 * Queues the stretch of the timer the storage holds (under a minute or a clock set back — nothing, and a word on
 * screen); true when time was sent. The entry is queued before the timer is forgotten: a crash between leaves the
 * timer, and a second «Стоп» of the same start is refused by Vault, not counted twice. Called under the lock.
 */
async function stopStored(s: Running, storage: PhoneStorage, now: number): Promise<boolean> {
  const timer = await storage.timer()
  if (!timer) return false
  const op = timerOp(timer, now)
  if (op) await s.outbox.add(op, s.snapshot)
  else s.outbox.notify(now < timer.startedAt ? CLOCK_BACK : SHORT_TIMER)
  await storage.saveTimer(null)
  return !!op
}

export function stopTimer(s: Running, storage: PhoneStorage, now: number): Promise<boolean> {
  return exclusive(TIMER_LOCK, () => stopStored(s, storage, now))
}

/** «Не записувати» (a forgotten timer): it stops, nothing goes to Vault. */
export function discardTimer(s: Running, storage: PhoneStorage): Promise<void> {
  return exclusive(TIMER_LOCK, async () => {
    if (!(await storage.timer())) return
    await storage.saveTimer(null)
    s.outbox.notify(DISCARDED)
  })
}

export function startTimer(
  s: Running,
  storage: PhoneStorage,
  target: TimerTarget,
  now: number
): Promise<PhoneTimer> {
  return exclusive(TIMER_LOCK, async () => {
    await stopStored(s, storage, now)
    const timer: PhoneTimer = { ...target, startedAt: now }
    await storage.saveTimer(timer)
    return timer
  })
}

/** Disconnecting with the timer running: its time is kept aside with what never reached Vault, to be copied. */
export function unsentTimer(timer: PhoneTimer | null, now: number): OutboxEntry[] {
  const op = timer && timerOp(timer, now)
  return op
    ? [{ id: toBase64Url(randomBytes(16)), op, createdAt: now, state: 'queued', message: null }]
    : []
}
