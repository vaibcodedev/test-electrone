/** The app-wide timer on a real database: one running record, reconcile, the idle question, trash and restore. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isNull } from 'drizzle-orm'
import { timeRecords } from '@main/db/schema'
import { IdleWatch, type IdleSource } from '@main/system/idle-watch'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIN = 60_000
let v: Vault
beforeEach(() => {
  v = openVault()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 25, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

const later = (min: number): void => {
  vi.setSystemTime(Date.now() + min * MIN)
}

async function card(): Promise<{ type: 'card'; id: string }> {
  const board = await v.api.boards.create({ title: 'Дошка' })
  const [col] = v.boards.columns(board.id)
  const c = await v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Верстка' })
  return { type: 'card', id: c.id }
}

const openRows = (): (typeof timeRecords.$inferSelect)[] =>
  v.db.orm.select().from(timeRecords).where(isNull(timeRecords.endedAt)).all()

describe('one running timer for the whole app', () => {
  it('a start on a CRM project stops the card timer; both keep their time', async () => {
    const c = await card()
    const p = await v.api.projects.create({ title: 'Сайт' })
    const first = await v.api.timer.start({ ...c, description: 'Кошик' })
    expect(first).toMatchObject({ entityType: 'card', title: 'Верстка', description: 'Кошик' })
    later(25)
    await v.api.time.start({ projectId: p.id })
    expect(openRows()).toHaveLength(1)
    expect((await v.api.timer.running())?.entityType).toBe('project')
    expect((await v.api.time.running())?.projectTitle).toBe('Сайт')
    expect(await v.api.timer.summary(c)).toEqual({
      totalMinutes: 25,
      billableMinutes: 25,
      count: 1
    })
    later(10)
    await v.api.timer.stop()
    expect(await v.api.timer.running()).toBeNull()
    expect((await v.api.projects.get(p.id))?.trackedMinutes).toBe(10)
  })

  it('a card timer is not a CRM one: time.running stays empty', async () => {
    await v.api.timer.start(await card())
    expect(await v.api.time.running()).toBeNull()
  })

  it('a stop under a minute keeps nothing', async () => {
    const c = await card()
    await v.api.timer.start(c)
    later(0.5)
    expect(await v.api.timer.stop()).toBeNull()
    expect(await v.api.timer.list(c)).toEqual([])
  })

  it('manual records: «Кінець раніше за початок» is refused, an edit recounts the minutes', async () => {
    const c = await card()
    const t = Date.now()
    await expect(v.api.timer.create({ ...c, startedAt: t, endedAt: t - MIN })).rejects.toThrow(
      /Кінець раніше/
    )
    const r = await v.api.timer.create({ ...c, startedAt: t - 90 * MIN, endedAt: t })
    expect(r).toMatchObject({ minutes: 90, source: 'manual' })
    const edited = await v.api.timer.update({ id: r.id, patch: { startedAt: t - 30 * MIN } })
    expect(edited.minutes).toBe(30)
  })
})

describe('reconcile on startup', () => {
  it('several running rows: the newest stays, the others end where it started', async () => {
    const c = await card()
    const p = await v.api.projects.create({ title: 'Сайт' })
    const t = Date.now()
    const row = (id: string, type: string, owner: string, startedAt: number): void => {
      v.db.orm
        .insert(timeRecords)
        .values({ id, entityType: type, entityId: owner, startedAt, createdAt: startedAt })
        .run()
    }
    row('a', 'card', c.id, t - 60 * MIN)
    row('b', 'project', p.id, t - 20 * MIN)
    v.timer.reconcile()
    expect(openRows().map((r) => r.id)).toEqual(['b'])
    expect(v.timer.find('a')).toMatchObject({ endedAt: t - 20 * MIN, minutes: 40 })
  })

  it('a running record whose owner went to the trash is closed when it was deleted', async () => {
    const c = await card()
    await v.api.timer.start(c)
    later(15)
    await v.api.cards.remove(c.id)
    later(60)
    expect(await v.api.timer.running()).toBeNull()
    expect((await v.api.timer.list(c))[0].minutes).toBe(15)
  })
})

describe('«Вас не було N хв»', () => {
  it('«Відкинути» cuts exactly the away time; the work after the return stays', async () => {
    const c = await card()
    const start = Date.now()
    await v.api.timer.start(c)
    later(60)
    v.timer.reportIdle(start + 20 * MIN, start + 50 * MIN, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({
      minutes: 30,
      reason: 'idle'
    })
    await v.api.timer.idleAnswer({ discard: true })
    const run = await v.api.timer.running()
    expect(run).toMatchObject({ startedAt: start + 50 * MIN, minutes: 10, pendingIdle: null })
    expect((await v.api.timer.summary(c)).totalMinutes).toBe(30)
  })

  it('«Залишити» keeps one record; an absence under 10 minutes is not asked about', async () => {
    const c = await card()
    const start = Date.now()
    await v.api.timer.start(c)
    later(40)
    v.timer.reportIdle(start + 5 * MIN, start + 12 * MIN, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toBeNull()
    v.timer.reportIdle(start + 5 * MIN, start + 30 * MIN, 'idle')
    await v.api.timer.idleAnswer({ discard: false })
    expect(await v.api.timer.list(c)).toHaveLength(1)
    expect((await v.api.timer.summary(c)).totalMinutes).toBe(40)
  })

  it('Vault closed with a timer running: the heartbeat gap becomes the question', async () => {
    const c = await card()
    await v.api.timer.start(c)
    expect(v.aliveAt).toBe(Date.now())
    later(5)
    v.timer.beat()
    later(45)
    v.timer.checkClosedGap()
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({
      reason: 'closed',
      minutes: 45
    })
  })

  it('IdleWatch: no input past the threshold, then input again → the timer gets [since, until]', async () => {
    let idle = 0
    const source: IdleSource = {
      idleSeconds: () => idle,
      onAway: () => () => undefined,
      onBack: () => () => undefined
    }
    const watch = new IdleWatch(source, v.timer)
    watch.start()
    const c = await card()
    const start = Date.now()
    await v.api.timer.start(c)
    later(30)
    idle = 25 * 60
    watch.check()
    later(5)
    idle = 2
    watch.check()
    watch.stop()
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({
      since: start + 5 * MIN,
      minutes: 30
    })
  })
})

describe('trash', () => {
  it('hours leave the week with the record and come back with «Відновити»; a purge deletes them', async () => {
    const c = await card()
    const t = Date.now()
    await v.api.timer.create({ ...c, startedAt: t - 60 * MIN, endedAt: t })
    const week = (): number => v.timer.minutesInRange(t - 24 * 60 * MIN, t)
    expect(week()).toBe(60)
    await v.api.cards.remove(c.id)
    expect(week()).toBe(0)
    v.trash.restore(c)
    expect(week()).toBe(60)
    await v.api.cards.remove(c.id)
    v.trash.purge(c)
    expect(v.db.orm.select().from(timeRecords).all()).toEqual([])
  })

  it('CRM numbers count projects only; the dashboard counts every live record', async () => {
    const c = await card()
    const p = await v.api.projects.create({ title: 'Сайт' })
    const t = Date.now()
    await v.api.timer.create({ ...c, startedAt: t - 30 * MIN, endedAt: t })
    await v.api.time.create({ projectId: p.id, startedAt: t - 60 * MIN, endedAt: t })
    expect(v.timer.minutesInRange(t - 120 * MIN, t)).toBe(90)
    expect((await v.api.projects.overview()).weekMinutes).toBe(60)
  })
})
