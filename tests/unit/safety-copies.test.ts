/**
 * Safety copies before an update (`pre-update-<version>-<time>.db`): the newest five by the time they were made stay,
 * whatever the version in the name — «beta.103» is newer than «beta.77», the release «0.1.0» newer than every beta.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { DbContext, KEEP_SAFETY_COPIES, staleSafetyCopies } from '@main/db/client'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const name = (version: string, day: number): string =>
  `pre-update-${version}-2020-11-${String(day).padStart(2, '0')}T10-00-00.db`

/** Made one after another: beta.5 (oldest) … the release 0.1.0 (newest). */
const HISTORY = [
  name('0.1.0-beta.5', 1),
  name('0.1.0-beta.24', 3),
  name('0.1.0-beta.77', 5),
  name('0.1.0-beta.99', 7),
  name('0.1.0-beta.103', 9),
  name('0.1.0-beta.104', 11),
  name('0.1.0', 13)
]

describe('staleSafetyCopies', () => {
  it('keeps the newest by time, not by the name', () => {
    const files = HISTORY.map((n) => ({ name: n, mtimeMs: 0 }))
    expect(staleSafetyCopies(files, 5).sort()).toEqual([HISTORY[0], HISTORY[1]].sort())
  })

  it('falls back to the file time when the name has none', () => {
    const files = [
      { name: 'pre-update-old.db', mtimeMs: 1 },
      { name: 'pre-update-new.db', mtimeMs: 3 },
      { name: 'pre-update-mid.db', mtimeMs: 2 }
    ]
    expect(staleSafetyCopies(files, 2)).toEqual(['pre-update-old.db'])
  })

  it('never names anything but pre-update copies', () => {
    const files = [
      { name: 'vault-2026-11-01T10-00-00.db', mtimeMs: 0 },
      { name: 'pre-update-x.db.part', mtimeMs: 0 },
      { name: 'notes.txt', mtimeMs: 0 },
      { name: name('0.1.0', 1), mtimeMs: 0 }
    ]
    expect(staleSafetyCopies(files, 0)).toEqual([name('0.1.0', 1)])
  })
})

describe('DbContext safety copy', () => {
  let dir = ''
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('after an update only the newest copies stay, other files untouched', () => {
    dir = mkdtempSync(join(tmpdir(), 'vault-safety-'))
    const backups = join(dir, 'backups')
    mkdirSync(backups)
    for (const n of HISTORY) writeFileSync(join(backups, n), '')
    writeFileSync(join(backups, 'vault-2020-01-01T00-00-00.db'), '')
    writeFileSync(join(backups, 'notes.txt'), '')

    // A database that knows migrations but has applied none of them: every shipped migration is pending.
    const file = join(dir, 'vault.db')
    const raw = new Database(file)
    raw.exec(
      'CREATE TABLE "__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)'
    )
    raw.close()

    const ctx = new DbContext(file, resolve('src/main/db/migrations'), backups, '0.1.0-test')
    ctx.open()
    ctx.close()

    const left = readdirSync(backups)
    const copies = left.filter((f) => f.startsWith('pre-update-'))
    expect(copies).toHaveLength(KEEP_SAFETY_COPIES)
    // The fresh copy (today) and the four newest of the history.
    expect(copies.some((f) => f.startsWith('pre-update-0.1.0-test-'))).toBe(true)
    for (const n of HISTORY.slice(-4)) expect(left).toContain(n)
    expect(left).toContain('vault-2020-01-01T00-00-00.db')
    expect(left).toContain('notes.txt')
  })
})
