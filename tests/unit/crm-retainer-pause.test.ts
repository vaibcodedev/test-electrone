/**
 * A retainer is not billed while its project is «На паузі»: the months stop at the pause, go on after it from where
 * they stopped (no catching up), and migration 0031 stops the paused ones at their last change without moving the
 * months billed before it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { monthsBilled, pauseChange } from '@main/domains/crm/shared'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')
const day = (month: number, d: number): number => new Date(2026, month, d, 12).getTime()

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

async function retainer(status: 'active' | 'paused' = 'active'): Promise<string> {
  const p = await v.api.projects.create({
    title: 'Підтримка',
    status,
    billing: 'retainer',
    fixedPrice: 500,
    currency: 'USD',
    startAt: day(0, 5)
  })
  return p.id
}

const at = async (
  ts: number,
  id: string
): Promise<{ months: number; owed: number; pausedAt: number | null }> => {
  vi.setSystemTime(ts)
  const s = (await v.api.projects.get(id))!
  return { months: s.retainerMonths, owed: s.outstandingAmount, pausedAt: s.pausedAt }
}

describe('a paused retainer', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(day(0, 10))
  })

  it('stops at the pause and goes on after it without billing the paused months', async () => {
    const id = await retainer()
    vi.setSystemTime(day(2, 10))
    await v.api.projects.update({ id, patch: { status: 'paused' } })
    // January–March were billed; nothing more while paused, however long.
    expect(await at(day(5, 20), id)).toEqual({ months: 3, owed: 1500, pausedAt: day(2, 10) })
    // Back to work on 10 June: 92 paused days (10 March → 10 June) are never billed.
    vi.setSystemTime(day(5, 10))
    await v.api.projects.update({ id, patch: { status: 'active' } })
    const back = (await v.api.projects.get(id))!
    expect(back.pausedAt).toBeNull()
    expect(back.pausedDays).toBe(92)
    // The paused months are not caught up: still 3 on the day of return and ten days later…
    expect((await at(day(5, 10), id)).months).toBe(3)
    expect((await at(day(5, 20), id)).months).toBe(3)
    // …the fourth month begins as the next anniversary of the active time (5 April + 92 days = 6 July).
    expect((await at(day(6, 5), id)).months).toBe(3)
    expect((await at(day(6, 6), id)).months).toBe(4)
  })

  it('a pause without return bills nothing after it', async () => {
    const id = await retainer()
    vi.setSystemTime(day(1, 20))
    await v.api.projects.update({ id, patch: { status: 'paused' } })
    expect((await at(day(11, 31), id)).months).toBe(2)
  })

  it('one paused from its start was never billed', async () => {
    vi.setSystemTime(day(0, 1))
    const id = await retainer('paused')
    expect((await at(day(0, 1), id)).pausedAt).toBe(day(0, 1))
    expect(await at(day(8, 1), id)).toMatchObject({ months: 0, owed: 0 })
  })

  it('months paid ahead stay paid: nothing more is owed while paused', async () => {
    const id = await retainer()
    await v.crm.paymentsApi().create({
      projectId: id,
      amount: 1500,
      currency: 'USD',
      status: 'paid',
      paidAt: day(0, 10)
    })
    vi.setSystemTime(day(1, 10))
    await v.api.projects.update({ id, patch: { status: 'paused' } })
    const s = await at(day(9, 1), id)
    expect(s).toMatchObject({ months: 2, owed: 0 })
    expect((await v.api.projects.get(id))!.paidAmount).toBe(1500)
  })

  it('finishing a paused retainer keeps the pause out of its months', async () => {
    const id = await retainer()
    vi.setSystemTime(day(1, 10))
    await v.api.projects.update({ id, patch: { status: 'paused' } })
    vi.setSystemTime(day(4, 10))
    await v.api.projects.update({ id, patch: { status: 'done' } })
    expect(await at(day(9, 1), id)).toMatchObject({ months: 2, owed: 1000, pausedAt: null })
  })

  it('a pause before the start or after «Ретейнер до» moves nothing', () => {
    const prev = { status: 'paused', pausedAt: day(0, 1), pausedDays: 0, updatedAt: day(0, 1) }
    expect(
      pauseChange(prev, { status: 'active', start: day(2, 1), dueAt: null }, day(1, 1))
    ).toEqual({ pausedAt: null, pausedDays: 0 })
    expect(
      pauseChange(
        { ...prev, pausedAt: day(3, 1) },
        { status: 'active', start: day(0, 1), dueAt: day(2, 1) },
        day(4, 1)
      )
    ).toEqual({ pausedAt: null, pausedDays: 0 })
    // A plain edit of a paused or active project leaves the pause alone.
    expect(pauseChange(prev, { status: 'paused', start: day(0, 1), dueAt: null })).toEqual({})
    expect(
      monthsBilled(day(0, 5), null, 'active', day(5, 5), day(5, 5), {
        pausedAt: null,
        pausedDays: 31
      })
    ).toBe(5)
  })
})

/** A database migrated up to (not including) `tag`, filled by `fill`, then opened by this version. */
function upgradeFrom(tag: string, fill: (db: DbContext) => void): void {
  const old = join(v.dir, 'old-migrations')
  cpSync(MIGRATIONS, old, { recursive: true })
  const journalFile = join(old, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
  journal.entries = journal.entries.filter((e) => e.tag < tag)
  writeFileSync(journalFile, JSON.stringify(journal))
  const file = join(v.dir, 'upgrade.db')
  const before = new DbContext(file, old)
  before.open()
  fill(before)
  before.close()
  v.db.close()
  copyFileSync(file, join(v.dir, 'vault.db'))
  v.db.open()
}

describe('migration 0031: retainer pauses', () => {
  it('stops a paused retainer at its last change; the months before it and active ones stay', async () => {
    const start = day(0, 5)
    const changed = day(3, 20)
    upgradeFrom('0031', (db) => {
      const ins = db.sqlite.prepare(
        `INSERT INTO projects (id, title, status, billing, fixed_price, currency, start_at, created_at, updated_at)
         VALUES (?, ?, ?, 'retainer', 500, 'USD', ?, ?, ?)`
      )
      ins.run('paused', 'На паузі', 'paused', start, start, changed)
      ins.run('active', 'У роботі', 'active', start, start, changed)
    })
    const rows = v.db.sqlite
      .prepare('SELECT id, paused_at AS a, paused_days AS d FROM projects ORDER BY id')
      .all()
    expect(rows).toEqual([
      { id: 'active', a: null, d: 0 },
      { id: 'paused', a: changed, d: 0 }
    ])
    vi.useFakeTimers({ toFake: ['Date'] })
    // Up to the last change the paused one is billed exactly as before the migration (it went on to today then).
    for (const ts of [day(0, 20), day(1, 5), day(2, 4), day(3, 20)]) {
      vi.setSystemTime(ts)
      const before = monthsBilled(start, null, 'active', ts)
      expect((await v.api.projects.get('paused'))!.retainerMonths).toBe(before)
      expect((await v.api.projects.get('active'))!.retainerMonths).toBe(before)
    }
    // Later the paused one stays at April; the active one goes on.
    vi.setSystemTime(day(9, 1))
    expect((await v.api.projects.get('paused'))!.retainerMonths).toBe(4)
    expect((await v.api.projects.get('active'))!.retainerMonths).toBe(9)
  })
})
