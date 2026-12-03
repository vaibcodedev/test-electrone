/**
 * Migration 0022 (time_entries → time_records) on a database of the previous version: every CRM number is the same
 * before and after — hours per project, money of hourly projects, the month and the week of the overview — a running
 * entry keeps running, a project in the trash gets its hours back with «Відновити», and a safety copy is made first.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { overlapMinutes, startOfMonth, startOfWeek } from '@main/core/util'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')
const MIN = 60_000
/** Wednesday 25.11.2026, 15:00 local. */
const NOW = new Date(2026, 10, 25, 15, 0).getTime()
const at = (day: number, h: number, m = 0): number => new Date(2026, 10, day, h, m).getTime()

interface Entry {
  id: string
  project: string
  startedAt: number
  endedAt: number | null
  billable: boolean
}

const PROJECTS = [
  { id: 'hourly', title: 'Погодинний', billing: 'hourly', rate: 40, deleted: false },
  { id: 'fixed', title: 'Фіксований', billing: 'fixed', rate: 0, deleted: false },
  { id: 'gone', title: 'У кошику', billing: 'hourly', rate: 25, deleted: true }
]

/** ~30 entries over the last six weeks: over midnight into Monday, non-billable, one running, one in the trash. */
function entries(): Entry[] {
  const list: Entry[] = []
  let n = 0
  const add = (
    project: string,
    startedAt: number,
    endedAt: number | null,
    billable = true
  ): void => {
    list.push({ id: `e${++n}`, project, startedAt, endedAt, billable })
  }
  for (let d = 0; d < 24; d++) {
    const day = 25 - d * 2 + (d % 3)
    const p = PROJECTS[d % 3].id
    const s = new Date(2026, 10, day, 9 + (d % 5), (d * 7) % 60).getTime()
    add(p, s, s + (35 + d * 11) * MIN, d % 4 !== 0)
  }
  add('hourly', at(22, 23), at(23, 1, 30)) // Sunday 23:00 → Monday 01:30: the week counts 90 of 150 minutes
  add('fixed', new Date(2026, 9, 31, 22).getTime(), at(1, 2)) // over the month boundary (October → November)
  add('gone', at(24, 10), at(24, 12, 15))
  add('hourly', at(25, 14, 10), at(25, 14, 10)) // a zero-length manual entry
  add('fixed', at(20, 8), at(20, 8, 45), false)
  add('hourly', at(25, 13, 20), null) // running: 100 minutes so far
  return list
}

const minutesOf = (e: Entry): number =>
  Math.max(0, Math.round(((e.endedAt ?? NOW) - e.startedAt) / MIN))

let v: Vault
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  v = openVault()
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

describe('migration 0022: CRM time moves to the app-wide timer', () => {
  it('keeps every CRM number, the running entry and the hours of a project in the trash', async () => {
    // The previous version: migrations up to 0021, the CRM log in time_entries.
    const old = join(v.dir, 'old-migrations')
    cpSync(MIGRATIONS, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0022')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    const project = before.sqlite.prepare(
      `INSERT INTO projects (id, title, billing, rate, currency, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, 'USD', ?, ?, ?)`
    )
    for (const p of PROJECTS)
      project.run(
        p.id,
        p.title,
        p.billing,
        p.rate,
        NOW - 90 * 24 * 60 * MIN,
        NOW,
        p.deleted ? NOW : null
      )
    const entry = before.sqlite.prepare(
      `INSERT INTO time_entries (id, project_id, description, started_at, ended_at, minutes, billable, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    const list = entries()
    expect(list.length).toBeGreaterThanOrEqual(30)
    for (const e of list)
      entry.run(
        e.id,
        e.project,
        `Робота ${e.id}`,
        e.startedAt,
        e.endedAt,
        e.endedAt === null ? 0 : minutesOf(e),
        e.billable ? 1 : 0,
        e.startedAt
      )
    before.close()

    // The numbers the CRM showed before the update (the logic of the old TimeTracker / CrmSummaries).
    const live = list.filter((e) => !PROJECTS.find((p) => p.id === e.project)!.deleted)
    const tracked = (id: string): number =>
      list.filter((e) => e.project === id).reduce((s, e) => s + minutesOf(e), 0)
    const billable = (id: string): number =>
      list.filter((e) => e.project === id && e.billable).reduce((s, e) => s + minutesOf(e), 0)
    const inRange = (from: number): number =>
      live.reduce((s, e) => s + overlapMinutes({ ...e, minutes: minutesOf(e) }, from, NOW, NOW), 0)

    // The update: a safety copy, then 0022.
    const backups = join(v.dir, 'backups')
    const after = new DbContext(file, MIGRATIONS, backups, '0.1.0-test')
    after.open()
    // 0022 and whatever came after it (the count is read from the journal, never hard-coded).
    const all = JSON.parse(readFileSync(join(MIGRATIONS, 'meta', '_journal.json'), 'utf8')) as {
      entries: { tag: string }[]
    }
    expect(after.migratedOnOpen).toBe(all.entries.filter((e) => e.tag >= '0022').length)
    after.close()
    expect(readdirSync(backups).some((f) => f.startsWith('pre-update-0.1.0-test'))).toBe(true)

    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()

    const projects = await v.api.projects.list({})
    expect(projects.map((p) => p.id).sort()).toEqual(['fixed', 'hourly'])
    for (const p of projects) {
      expect(p.trackedMinutes).toBe(tracked(p.id))
      if (p.billing === 'hourly')
        expect(p.earnedAmount).toBe(Math.round((billable(p.id) / 60) * 40 * 100) / 100)
    }
    const overview = await v.api.projects.overview()
    expect(overview.monthMinutes).toBe(inRange(startOfMonth(NOW)))
    expect(overview.weekMinutes).toBe(inRange(startOfWeek(NOW)))

    const running = await v.api.time.running()
    expect(running).toMatchObject({ id: list.at(-1)!.id, projectId: 'hourly', minutes: 100 })
    expect((await v.api.timer.running())?.source).toBe('crm')
    const copied = await v.api.time.list({ projectId: 'hourly' })
    expect(copied.map((e) => e.id).sort()).toEqual(
      list
        .filter((e) => e.project === 'hourly')
        .map((e) => e.id)
        .sort()
    )

    v.trash.restore({ type: 'project', id: 'gone' })
    expect((await v.api.projects.get('gone'))?.trackedMinutes).toBe(tracked('gone'))
  })
})
