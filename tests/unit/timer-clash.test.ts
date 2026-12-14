/**
 * The timer's edges on a real database: a bare duration finds free time before the running timer and across midnight
 * or a DST change (lengths are in ms, the wall clock changes nothing), an edit that would count hours twice is
 * refused, a deleted CRM project stops its timer, and the idle question at its exact threshold.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

async function project(title = 'Сайт'): Promise<{ type: 'project'; id: string }> {
  return { type: 'project', id: (await v.api.projects.create({ title })).id }
}

describe('a bare duration finds free time', () => {
  it('nothing in the way: kept as it was given', async () => {
    const p = await project()
    const t = Date.now()
    const r = await v.api.timer.create({ ...p, startedAt: t - 30 * MIN, endedAt: t, fit: true })
    expect([r.startedAt, r.endedAt]).toEqual([t - 30 * MIN, t])
  })

  it('goes before the running timer, whoever it runs on', async () => {
    const p = await project()
    const other = await project('Інший')
    await v.api.timer.start(other)
    const started = Date.now()
    later(10)
    const t = Date.now()
    const r = await v.api.timer.create({ ...p, startedAt: t - 30 * MIN, endedAt: t, fit: true })
    expect([r.startedAt, r.endedAt]).toEqual([started - 30 * MIN, started])
    expect((await v.api.timer.running())?.entityId).toBe(other.id)
  })

  it('slides past several records in a row and keeps its length', async () => {
    const p = await project()
    const t = Date.now()
    await v.api.timer.create({ ...p, startedAt: t - 20 * MIN, endedAt: t })
    await v.api.timer.create({ ...p, startedAt: t - 50 * MIN, endedAt: t - 20 * MIN })
    await v.api.timer.create({ ...p, startedAt: t - 90 * MIN, endedAt: t - 60 * MIN })
    // The 10 minutes between the second and the third are too short for 15: it goes before the third.
    const r = await v.api.timer.create({ ...p, startedAt: t - 15 * MIN, endedAt: t, fit: true })
    expect([r.startedAt, r.endedAt]).toEqual([t - 105 * MIN, t - 90 * MIN])
    // 10 fit exactly into that gap.
    const gap = await v.api.timer.create({ ...p, startedAt: t - 10 * MIN, endedAt: t, fit: true })
    expect([gap.startedAt, gap.endedAt]).toEqual([t - 60 * MIN, t - 50 * MIN])
  })

  it.each([
    ['midnight', new Date(2026, 10, 26, 0, 20).getTime()],
    // The EU clocks go back at 01:00 UTC on 25 October 2026, whatever the zone of the machine.
    ['a DST change', Date.UTC(2026, 9, 25, 1, 20)]
  ])('across %s it keeps its length in minutes', async (_, at) => {
    vi.setSystemTime(at)
    const p = await project()
    await v.api.timer.create({ ...p, startedAt: at - 40 * MIN, endedAt: at })
    const r = await v.api.timer.create({ ...p, startedAt: at - 60 * MIN, endedAt: at, fit: true })
    expect(r.endedAt).toBe(at - 40 * MIN)
    expect(r.endedAt! - r.startedAt).toBe(60 * MIN)
    expect(r.minutes).toBe(60)
  })

  it('an explicit interval is never moved: over a record it is refused', async () => {
    const p = await project()
    const t = Date.now()
    await v.api.timer.create({ ...p, startedAt: t - 60 * MIN, endedAt: t })
    await expect(v.api.timer.create({ ...p, startedAt: t - 30 * MIN, endedAt: t })).rejects.toThrow(
      /перетинається/
    )
    expect(await v.api.timer.list(p)).toHaveLength(1)
  })
})

describe('an edit that would count hours twice', () => {
  it('a finished record moved over the running timer is refused and stays as it was', async () => {
    const p = await project()
    const t = Date.now()
    const r = await v.api.timer.create({ ...p, startedAt: t - 90 * MIN, endedAt: t - 60 * MIN })
    await v.api.timer.start(p)
    later(30)
    await expect(
      v.api.timer.update({ id: r.id, patch: { endedAt: Date.now() - 10 * MIN } })
    ).rejects.toThrow(/запущений таймер/)
    expect(v.timer.find(r.id)).toMatchObject({ endedAt: t - 60 * MIN })
  })

  it('the running record’s start moved into an earlier record is refused', async () => {
    const p = await project()
    const t = Date.now()
    await v.api.timer.create({ ...p, startedAt: t - 90 * MIN, endedAt: t - 60 * MIN })
    const run = await v.api.timer.start(p)
    later(5)
    await expect(
      v.api.timer.update({ id: run.id, patch: { startedAt: t - 70 * MIN } })
    ).rejects.toThrow(/перетинається/)
    // Up to where the earlier one ended is fine.
    const moved = await v.api.timer.update({ id: run.id, patch: { startedAt: t - 60 * MIN } })
    expect(moved.startedAt).toBe(t - 60 * MIN)
  })
})

describe('the running timer', () => {
  it('«Стоп» with nothing running keeps nothing', async () => {
    expect(await v.api.timer.stop()).toBeNull()
    expect(await v.api.timer.running()).toBeNull()
  })

  it('a deleted CRM project stops its timer; the time until then stays', async () => {
    const p = await project()
    await v.api.time.start({ projectId: p.id })
    later(15)
    await v.api.projects.remove(p.id)
    later(60)
    expect(await v.api.timer.running()).toBeNull()
    expect(await v.api.time.running()).toBeNull()
    expect((await v.api.timer.list(p)).map((r) => r.minutes)).toEqual([15])
  })

  it('no time for a project that is gone', async () => {
    const p = await project()
    await v.api.projects.remove(p.id)
    const t = Date.now()
    await expect(
      v.api.timer.create({ ...p, startedAt: t - 30 * MIN, endedAt: t })
    ).rejects.toThrow()
    await expect(v.api.timer.start(p)).rejects.toThrow()
  })
})

describe('the idle question at its threshold', () => {
  it('asked from exactly the threshold, not a moment before', async () => {
    const p = await project()
    const start = Date.now()
    await v.api.timer.start(p)
    later(60)
    v.timer.reportIdle(start + 10 * MIN, start + 20 * MIN - 1, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toBeNull()
    v.timer.reportIdle(start + 30 * MIN, start + 40 * MIN, 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({ minutes: 10 })
  })

  it('away before the timer started counts from its start; with no timer nothing is asked', async () => {
    const p = await project()
    v.timer.reportIdle(Date.now() - 60 * MIN, Date.now(), 'idle')
    expect(v.timer.current()).toBeNull()
    const start = Date.now()
    await v.api.timer.start(p)
    later(15)
    v.timer.reportIdle(start - 60 * MIN, Date.now(), 'idle')
    expect((await v.api.timer.running())?.pendingIdle).toMatchObject({ since: start, minutes: 15 })
  })

  it('a heartbeat from before the timer started is no closed gap', async () => {
    const p = await project()
    v.aliveAt = Date.now() - 120 * MIN
    await v.api.timer.start(p)
    v.aliveAt = Date.now() - 120 * MIN
    later(30)
    v.timer.checkClosedGap()
    expect((await v.api.timer.running())?.pendingIdle).toBeNull()
  })
})
