/**
 * The phone's timer over its storage and outbox (the controller holds the state): «Старт» keeps a start moment,
 * «Стоп» queues the stretch like anything added here. One timer: a start stops the running one first, as on the
 * computer.
 */
import { randomBytes, toBase64Url } from '@shared/domain/phone/encoding'
import type { OutboxEntry } from '@shared/domain/phone'
import { timerOp, type PhoneTimer, type TimerTarget } from '../model/timer'
import type { OutboxController } from './outbox-controller'
import type { PhoneStorage } from './storage'

export const SHORT_TIMER = 'Таймер ішов менше хвилини — час не записано (як і на комп’ютері)'

interface Running {
  timer: PhoneTimer | null
  outbox: OutboxController
  snapshot: Parameters<OutboxController['add']>[1]
}

/**
 * Queues the running stretch (under a minute — nothing, and a word on screen); true when time was sent. The entry is
 * queued before the timer is forgotten: a crash between leaves the timer, and a second «Стоп» of the same start is
 * refused by Vault, not counted twice.
 */
export async function stopTimer(s: Running, storage: PhoneStorage, now: number): Promise<boolean> {
  if (!s.timer) return false
  const op = timerOp(s.timer, now)
  if (op) await s.outbox.add(op, s.snapshot)
  else s.outbox.notify(SHORT_TIMER)
  await storage.saveTimer(null)
  return !!op
}

export async function startTimer(
  s: Running,
  storage: PhoneStorage,
  target: TimerTarget,
  now: number
): Promise<PhoneTimer> {
  await stopTimer(s, storage, now)
  const timer: PhoneTimer = { ...target, startedAt: now }
  await storage.saveTimer(timer)
  return timer
}

/** Disconnecting with the timer running: its time is kept aside with what never reached Vault, to be copied. */
export function unsentTimer(timer: PhoneTimer | null, now: number): OutboxEntry[] {
  const op = timer && timerOp(timer, now)
  return op
    ? [{ id: toBase64Url(randomBytes(16)), op, createdAt: now, state: 'queued', message: null }]
    : []
}
