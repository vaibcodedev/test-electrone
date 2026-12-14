/** The app-wide timer on a real database: one running record, reconcile, the idle question, trash and restore. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isNull, sql } from 'drizzle-orm'
import { devProjects, timeRecords } from '@main/db/schema'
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

describe('the same hours are never counted twice', () => {
  it('a manual record over another one of its owner is refused; another owner or touching ends are fine', async () => {
    const c = await card()
    const t = Date.now()
    await v.api.timer.create({ ...c, startedAt: t - 120 * MIN, endedAt: t - 60 * MIN })
    await expect(
      v.api.timer.create({ ...c, startedAt: t - 90 * MIN, endedAt: t - 30 * MIN })
    ).rejects.toThrow(/перетинається з іншим записом/)
    const next = await v.api.timer.create({ ...c, startedAt: t - 60 * MIN, endedAt: t - 30 * MIN })
    // An edit that runs into the record before it is refused too, and changes nothing.
    await expect(
      v.api.timer.update({ id: next.id, patch: { startedAt: t - 100 * MIN } })
    ).rejects.toThrow(/перетинається/)
    expect(v.timer.find(next.id)).toMatchObject({ startedAt: t - 60 * MIN })
    const p = await v.api.projects.create({ title: 'Сайт' })
    await v.api.time.create({ projectId: p.id, startedAt: t - 90 * MIN, endedAt: t - 30 * MIN })
  })

  it('a bare duration slides back past what was recorded, keeping its length', async () => {
    const c = await card()
    const t = Date.now()
    await v.api.timer.create({ ...c, startedAt: t - 90 * MIN, endedAt: t })
    const r = await v.api.timer.create({ ...c, startedAt: t - 30 * MIN, endedAt: t, fit: true })
    expect(r.endedAt! - r.startedAt).toBe(30 * MIN)
    expect(r.endedAt).toBe(t - 90 * MIN)
    // Two in a row: each goes before the previous one.
    const r2 = await v.api.timer.create({ ...c, startedAt: t - 15 * MIN, endedAt: t, fit: true })
    expect(r2.endedAt).toBe(r.startedAt)
    expect(r2.endedAt! - r2.startedAt).toBe(15 * MIN)
  })

  it('a manual record over the running timer is refused', async () => {
    const c = await card()
    const p = await v.api.projects.create({ title: 'Сайт' })
    await v.api.time.start({ projectId: p.id })
    later(60)
    const t = Date.now()
    await expect(
      v.api.timer.create({ ...c, startedAt: t - 30 * MIN, endedAt: t - 10 * MIN })
    ).rejects.toThrow(/запущений таймер/)
    // Before the timer started — fine.
    await v.api.timer.create({ ...c, startedAt: t - 120 * MIN, endedAt: t - 60 * MIN })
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

/** A local project as «Додати проєкт» leaves it (straight into the table: no folder, no git). */
function devProject(name: string): { type: 'devProject'; id: string } {
  const id = `dev-${name}`
  const t = Date.now()
  v.db.orm
    .insert(devProjects)
    .values({ id, name, path: `C:/code/${name}`, createdAt: t, updatedAt: t })
    .run()
  return { type: 'devProject', id }
}

describe('local projects and checklist runs', () => {
  it('a local project is timed like any record and «Прибрати з Vault» takes its time along', async () => {
    const d = devProject('vault')
    const run = await v.api.timer.start(d)
    expect(run).toMatchObject({ entityType: 'devProject', title: 'vault' })
    later(20)
    expect(v.timer.minutesInRange(Date.now() - 60 * MIN, Date.now())).toBe(20)
    await v.api.devProjects.remove(d.id)
    expect(await v.api.timer.running()).toBeNull()
    expect(v.db.orm.select().from(timeRecords).all()).toEqual([])
  })

  it('a removal that fails keeps the time: project and records go in one transaction', async () => {
    const d = devProject('kept')
    const t = Date.now()
    await v.api.timer.create({ ...d, startedAt: t - 30 * MIN, endedAt: t })
    v.db.orm.run(
      sql.raw(
        "CREATE TRIGGER no_delete BEFORE DELETE ON time_records BEGIN SELECT RAISE(ABORT, 'kept'); END"
      )
    )
    await expect(v.api.devProjects.remove(d.id)).rejects.toThrow()
    expect(v.db.orm.select().from(devProjects).all()).toHaveLength(1)
    expect(await v.api.timer.summary(d)).toMatchObject({ totalMinutes: 30 })
  })

  it('a checklist run takes the timer, its template refuses it', async () => {
    const tpl = await v.api.checklists.create({ title: 'Реліз', kind: 'template' })
    await expect(v.api.timer.start({ type: 'checklist', id: tpl.id })).rejects.toThrow(/запуску/)
    const run = await v.api.checklists.instantiate({ templateId: tpl.id, title: 'Реліз 1.0' })
    expect(await v.api.timer.start({ type: 'checklist', id: run.id })).toMatchObject({
      title: 'Реліз 1.0'
    })
  })

  it('recent owners for the tray: newest first, once each, none in the trash', async () => {
    const c = await card()
    const d = devProject('site')
    const p = await v.api.projects.create({ title: 'CRM' })
    const t = Date.now()
    const rec = (
      target: { type: 'card' | 'project' | 'devProject'; id: string },
      ago: number
    ): Promise<unknown> =>
      v.api.timer.create({
        type: target.type,
        id: target.id,
        startedAt: t - ago * MIN,
        endedAt: t - ago * MIN + MIN
      })
    await rec({ type: 'project', id: p.id }, 300)
    await rec(c, 200)
    await rec(d, 100)
    await rec(c, 50)
    expect(v.timer.recent(3).map((r) => r.title)).toEqual(['Верстка', 'site', 'CRM'])
    await v.api.cards.remove(c.id)
    expect(v.timer.recent(3).map((r) => r.title)).toEqual(['site', 'CRM'])
  })
})

describe('idle threshold (Налаштування → Таймер)', () => {
  it('30 minutes: 20 away is not asked about, 40 is', async () => {
    v.idleMinutes = 30
    const c = await card()
    const start = Date.now()
    await v.api.timer.start(c)
    later(60)
    v.timer.reportIdle(start, start + 20 * MIN, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toBeNull()
    v.timer.reportIdle(start, start + 40 * MIN, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({ minutes: 40 })
  })

  it('off: neither the idle watch nor a closed Vault asks anything', async () => {
    v.idleMinutes = 0
    let idle = 0
    const watch = new IdleWatch(
      { idleSeconds: () => idle, onAway: () => () => undefined, onBack: () => () => undefined },
      v.timer
    )
    watch.start()
    const c = await card()
    await v.api.timer.start(c)
    later(60)
    idle = 50 * 60
    watch.check()
    idle = 1
    watch.check()
    watch.stop()
    later(120)
    v.timer.checkClosedGap()
    expect((await v.api.timer.running())?.pendingIdle).toBeNull()
  })
})
