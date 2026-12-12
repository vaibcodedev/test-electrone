/** The phone's own timer: what it runs on, one at a time, «Стоп» → an entry for Vault, offline and disconnecting. */
import { describe, expect, it } from 'vitest'
import { importDataKey, newDataKey } from '@shared/domain/phone/crypto'
import { SNAPSHOT_FORMAT, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import { PhoneController, type ReadyState } from '../../src/mobile/lib/controller'
import { MemoryPhoneStorage } from '../../src/mobile/lib/memory-storage'
import { CLOCK_BACK, DISCARDED, SHORT_TIMER } from '../../src/mobile/lib/phone-timer'
import { opText } from '../../src/mobile/model/outbox-text'
import { pendingItems } from '../../src/mobile/model/pending'
import { elapsed, timerOp, timerTarget, type TimerTarget } from '../../src/mobile/model/timer'

const ORIGIN = 'https://vault-phone.example.workers.dev'
const MIN = 60_000
const T0 = new Date(2026, 11, 11, 9).getTime()

const snapshot = {
  format: SNAPSHOT_FORMAT,
  protocol: 1,
  createdAt: T0,
  appVersion: 't',
  sections: {
    clients: { clients: [], projects: [{ id: 'p1', title: 'Сайт' }] },
    checklists: [
      { id: 'r1', kind: 'run', title: 'Реліз', items: [] },
      { id: 't1', kind: 'template', title: 'Шаблон', items: [] }
    ]
  }
} as unknown as PhoneSnapshot

async function ready(): Promise<{ app: PhoneController; storage: MemoryPhoneStorage }> {
  const storage = new MemoryPhoneStorage()
  storage.paired = { url: ORIGIN, read: 'r', key: await importDataKey(newDataKey()) }
  // Offline: everything waits on the phone.
  const app = new PhoneController(
    storage,
    async () => {
      throw new TypeError('offline')
    },
    ORIGIN
  )
  await app.start()
  return { app, storage }
}

const state = (app: PhoneController): ReadyState => app.getState() as ReadyState

describe('phone timer', () => {
  it('runs on a CRM project and a checklist run, not on a template', () => {
    expect(timerTarget('clients', 'p-p1', snapshot)).toMatchObject({
      op: 'project.time',
      id: 'p1',
      title: 'Сайт'
    })
    expect(timerTarget('checklists', 'r1', snapshot)).toMatchObject({ op: 'checklist.time' })
    expect(timerTarget('checklists', 't1', snapshot)).toBeNull()
    expect(timerTarget('clients', 'c-k1', snapshot)).toBeNull()
  })

  it('counts from its start; «Стоп» queues the stretch, a day at most, nothing under a minute', () => {
    expect(elapsed(3_909_000)).toBe('1:05:09')
    const t = { ...timerTarget('clients', 'p-p1', snapshot)!, startedAt: T0 }
    expect(timerOp(t, T0 + 59_000)).toBeNull()
    expect(timerOp(t, T0 + 30 * MIN)).toEqual({
      type: 'project.time',
      id: 'p1',
      startedAt: T0,
      endedAt: T0 + 30 * MIN
    })
    expect(timerOp(t, T0 + 30 * 3600_000)?.endedAt).toBe(T0 + 24 * 3600_000)
  })

  it('one timer on the phone: a start elsewhere stops the first and sends its time', async () => {
    const { app, storage } = await ready()
    const project = timerTarget('clients', 'p-p1', snapshot) as TimerTarget
    const run = timerTarget('checklists', 'r1', snapshot) as TimerTarget
    await app.startTimer(project, T0)
    expect(storage.running).toMatchObject({ id: 'p1', startedAt: T0 })
    await app.startTimer(run, T0 + 40 * MIN)
    expect(state(app).timer).toMatchObject({ id: 'r1', startedAt: T0 + 40 * MIN })
    const queued = state(app)
      .outbox.getView()
      .entries.map((e) => e.op)
    expect(queued).toEqual([
      { type: 'project.time', id: 'p1', startedAt: T0, endedAt: T0 + 40 * MIN }
    ])
    // Under a minute: nothing is sent, the phone says why.
    expect(await app.stopTimer(T0 + 40 * MIN + 30_000)).toBe(false)
    expect(state(app).timer).toBeNull()
    expect(storage.running).toBeNull()
    expect(state(app).outbox.getView().notice?.text).toBe(SHORT_TIMER)
    expect(state(app).outbox.getView().entries).toHaveLength(1)
    // The entry as a card of its section and as text to copy.
    const [card] = pendingItems('clients', snapshot, state(app).outbox.getView())
    expect(card).toMatchObject({ title: 'Сайт', hint: 'Час на проєкті', aside: '40 хв' })
    expect(opText(queued[0] as never)).toContain('Тривалість: 40 хв')
  })

  it('a clock set back: nothing sent, the phone says why; «Не записувати» sends nothing', async () => {
    const { app, storage } = await ready()
    const project = timerTarget('clients', 'p-p1', snapshot) as TimerTarget
    await app.startTimer(project, T0)
    expect(await app.stopTimer(T0 - 5 * MIN)).toBe(false)
    expect(state(app).outbox.getView().notice?.text).toBe(CLOCK_BACK)
    await app.startTimer(project, T0)
    await app.discardTimer()
    expect(storage.running).toBeNull()
    expect(state(app).timer).toBeNull()
    expect(state(app).outbox.getView().entries).toEqual([])
    expect(state(app).outbox.getView().notice?.text).toBe(DISCARDED)
  })

  it('two copies of the app: the timer the storage holds is the one stopped, never written over', async () => {
    const { app: tab, storage } = await ready()
    const other = new PhoneController(
      storage,
      async () => {
        throw new TypeError('offline')
      },
      ORIGIN
    )
    await other.start()
    await tab.startTimer(timerTarget('clients', 'p-p1', snapshot)!, T0)
    // The other copy still shows no timer and starts one: the tab's is stopped and its time queued first.
    await other.startTimer(timerTarget('checklists', 'r1', snapshot)!, T0 + 30 * MIN)
    expect(storage.running).toMatchObject({ id: 'r1' })
    expect(storage.queue.map((e) => e.op)).toEqual([
      { type: 'project.time', id: 'p1', startedAt: T0, endedAt: T0 + 30 * MIN }
    ])
    // The tab's «Стоп» stops what runs now (the other copy's), not a timer it remembers.
    expect(await tab.stopTimer(T0 + 50 * MIN)).toBe(true)
    expect(storage.running).toBeNull()
    expect(storage.queue.map((e) => e.op.type)).toEqual(['project.time', 'checklist.time'])
  })

  it('survives a restart of the app and is kept aside when the phone is disconnected', async () => {
    const { app, storage } = await ready()
    await app.startTimer(timerTarget('clients', 'p-p1', snapshot)!, Date.now() - 10 * MIN)
    const again = new PhoneController(
      storage,
      async () => ({ status: 503, text: async () => '' }),
      ORIGIN
    )
    await again.start()
    expect(state(again).timer).toMatchObject({ id: 'p1' })
    await again.disconnect()
    expect(storage.running).toBeNull()
    expect(storage.aside.map((e) => e.op.type)).toEqual(['project.time'])
  })
})
