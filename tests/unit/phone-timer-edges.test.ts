/** The phone's timer at its edges: the exact minute and day, «Стоп» with nothing running, the computer's timer. */
import { describe, expect, it } from 'vitest'
import { importDataKey, newDataKey } from '@shared/domain/phone/crypto'
import { PHONE_TIME_MAX_MS, PHONE_TIME_MIN_MS } from '@shared/domain/phone/ops-time'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import {
  SNAPSHOT_FORMAT,
  type ComputerTimer,
  type PhoneSnapshot
} from '@shared/domain/phone/snapshot'
import { PhoneController, type ReadyState } from '../../src/mobile/lib/controller'
import { MemoryPhoneStorage } from '../../src/mobile/lib/memory-storage'
import { unsentTimer } from '../../src/mobile/lib/phone-timer'
import {
  computerTimerKey,
  elapsed,
  FORGOTTEN_MS,
  timerOp,
  timerTarget,
  type PhoneTimer
} from '../../src/mobile/model/timer'

const ORIGIN = 'https://vault-phone.example.workers.dev'
const T0 = new Date(2026, 11, 11, 9).getTime()

const snapshot = {
  format: SNAPSHOT_FORMAT,
  protocol: 1,
  createdAt: T0,
  appVersion: 't',
  sections: { clients: { clients: [], projects: [{ id: 'p1', title: 'Сайт' }] } }
} as unknown as PhoneSnapshot

const timer: PhoneTimer = {
  op: 'project.time',
  id: 'p1',
  section: 'clients',
  key: 'p-p1',
  title: 'Сайт',
  startedAt: T0
}

async function ready(): Promise<{ app: PhoneController; storage: MemoryPhoneStorage }> {
  const storage = new MemoryPhoneStorage()
  storage.paired = { url: ORIGIN, read: 'r', key: await importDataKey(newDataKey()) }
  const offline = async (): Promise<never> => {
    throw new TypeError('offline')
  }
  const app = new PhoneController(storage, offline, ORIGIN)
  await app.start()
  return { app, storage }
}

const running = (type: string, id: string): ComputerTimer => ({
  type,
  id,
  title: 'x',
  startedAt: T0
})

const view = (app: PhoneController): ReturnType<ReadyState['outbox']['getView']> =>
  (app.getState() as ReadyState).outbox.getView()

describe('the phone timer at its edges', () => {
  it('a minute exactly is sent, a moment less is not; a day exactly is the most', () => {
    expect(timerOp(timer, T0 + PHONE_TIME_MIN_MS)?.endedAt).toBe(T0 + PHONE_TIME_MIN_MS)
    expect(timerOp(timer, T0 + PHONE_TIME_MIN_MS - 1)).toBeNull()
    expect(timerOp(timer, T0 + PHONE_TIME_MAX_MS)?.endedAt).toBe(T0 + PHONE_TIME_MAX_MS)
    expect(timerOp(timer, T0 + 3 * PHONE_TIME_MAX_MS)?.endedAt).toBe(T0 + PHONE_TIME_MAX_MS)
    // What it makes is what Vault takes, at both edges.
    for (const at of [T0 + PHONE_TIME_MIN_MS, T0 + 3 * PHONE_TIME_MAX_MS])
      expect(phoneOpSchema.safeParse(timerOp(timer, at)).success).toBe(true)
  })

  it('a clock set back makes nothing, and nothing is kept aside on disconnecting', () => {
    expect(timerOp(timer, T0 - 1)).toBeNull()
    expect(unsentTimer(timer, T0 - 60_000)).toEqual([])
    expect(unsentTimer(timer, T0 + 30_000)).toEqual([])
    expect(unsentTimer(null, T0)).toEqual([])
    expect(unsentTimer(timer, T0 + 5 * 60_000)).toMatchObject([
      { state: 'queued', op: { type: 'project.time', id: 'p1' } }
    ])
  })

  it('«Стоп» or «Не записувати» with nothing running changes nothing and says nothing', async () => {
    const { app, storage } = await ready()
    expect(await app.stopTimer(T0)).toBe(false)
    await app.discardTimer()
    expect(storage.running).toBeNull()
    expect(view(app).entries).toEqual([])
    expect(view(app).notice).toBeNull()
  })

  it('asks about a forgotten timer from twelve hours, well before the day it is cut at', () => {
    expect(FORGOTTEN_MS).toBe(12 * 3600_000)
    expect(FORGOTTEN_MS).toBeLessThan(PHONE_TIME_MAX_MS)
  })

  it('the counter never runs below zero and goes past a day', () => {
    expect(elapsed(-5_000)).toBe('0:00:00')
    expect(elapsed(59_999)).toBe('0:00:59')
    expect(elapsed(25 * 3600_000)).toBe('25:00:00')
  })

  it('the computer’s timer is found on the phone for a project or a run only', () => {
    expect(computerTimerKey(running('project', 'p1'))).toEqual({
      section: 'clients',
      key: 'p-p1'
    })
    expect(computerTimerKey(running('checklist', 'r1'))).toEqual({
      section: 'checklists',
      key: 'r1'
    })
    expect(computerTimerKey(running('card', 'c1'))).toBeNull()
  })

  it('a project the snapshot no longer has, or a section without timers, has no timer', () => {
    expect(timerTarget('clients', 'p-gone', snapshot)).toBeNull()
    expect(timerTarget('checklists', 'r1', snapshot)).toBeNull()
    expect(timerTarget('ideas', 'p-p1', snapshot)).toBeNull()
  })
})
