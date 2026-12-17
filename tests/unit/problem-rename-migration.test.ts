/**
 * Migration 0035: «Проблема» is `problem` in the data too (table `fixes` → `problems`, type `fix` → `problem`,
 * `vault:fix/` links → `vault:problem/`). On a database of the previous version every problem keeps its values, and
 * its tags, links, pins, files, hours, trash place and search hit follow it; the safety copy is taken first.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import Database from 'better-sqlite3'
import { DbContext } from '@main/db/client'
import { KnowledgeModule } from '@main/domains/knowledge'
import { PinService } from '@main/services/pin-service'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

/** A database migrated up to (not including) `tag`, filled by `fill`; `reopen` opens it with this version. */
function oldDatabase(tag: string, fill: (s: Database.Database) => void): string {
  const old = join(v.dir, 'old-migrations')
  cpSync(MIGRATIONS, old, { recursive: true })
  const journalFile = join(old, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
  journal.entries = journal.entries.filter((e) => e.tag < tag)
  writeFileSync(journalFile, JSON.stringify(journal))
  const file = join(v.dir, 'upgrade.db')
  const before = new DbContext(file, old)
  before.open()
  fill(before.sqlite)
  before.close()
  return file
}

const LINK = 'Див. [Hydration](vault:fix/p1) і [нотатку](vault:note/n1).'

function fillOld(s: Database.Database): void {
  const add = s.prepare(
    `INSERT INTO fixes (id, title, error_text, cause, solution, context, resolved, project_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, 'boom', 'кеш', ?, 'Vite', ?, NULL, 1, 2, ?)`
  )
  add.run('p1', 'Hydration mismatch', 'Очистити кеш', 1, null)
  add.run('p2', 'Шукаю рішення', LINK, 0, null)
  add.run('p3', 'У кошику', '', 0, 5)
  s.prepare(
    `INSERT INTO notes (id, title, body, folder, created_at, updated_at) VALUES ('n1', 'Нотатка', ?, '', 1, 7)`
  ).run(LINK)
  s.prepare(`INSERT INTO tags (id, name, created_at) VALUES ('t1', 'react', 1)`).run()
  s.prepare(
    `INSERT INTO entity_tags (entity_type, entity_id, tag_id) VALUES ('fix', 'p1', 't1')`
  ).run()
  s.prepare(
    `INSERT INTO entity_links (id, from_type, from_id, to_type, to_id, created_at)
     VALUES ('l1', 'fix', 'p1', 'note', 'n1', 1), ('l2', 'note', 'n1', 'fix', 'p2', 1)`
  ).run()
  s.prepare(
    `INSERT INTO pins (entity_type, entity_id, kind, position, created_at) VALUES ('fix', 'p1', 'favorite', 0, 1)`
  ).run()
  s.prepare(
    `INSERT INTO attachments (id, entity_type, entity_id, path, original_name, mime, size, created_at)
     VALUES ('a1', 'fix', 'p1', '2026/01/a1.png', 'shot.png', 'image/png', 3, 1)`
  ).run()
  s.prepare(
    `INSERT INTO time_records (id, entity_type, entity_id, description, started_at, ended_at, minutes, billable, source, created_at)
     VALUES ('r1', 'fix', 'p1', '', 1, 2, 30, 1, 'manual', 1)`
  ).run()
  s.prepare(
    `INSERT INTO search_index (entity_type, entity_id, title, body) VALUES ('fix', 'p1', 'Hydration mismatch', 'boom кеш')`
  ).run()
  s.prepare(
    `INSERT INTO weekly_reviews (id, week_start, snapshot, summary, plan, created_at, updated_at)
     VALUES ('w1', '2026-12-07', ?, ?, '', 1, 1)`
  ).run(
    JSON.stringify({
      done: [{ type: 'fix', id: 'p1', title: 'Hydration mismatch' }],
      pending: [
        { title: 'x', items: [{ type: 'fix', id: 'p2', title: 'y', route: '/fixes?open=p2' }] }
      ]
    }),
    LINK
  )
}

const count = (s: Database.Database, sql: string): number =>
  (s.prepare(sql).get() as { c: number }).c

describe('migration 0035: «Проблема» is `problem` in the data', () => {
  it('keeps every problem and moves its tags, links, pins, files, hours and search to the new type', async () => {
    const file = oldDatabase('0035', fillOld)
    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()
    const s = v.db.sqlite

    // The table under its new name, every row and value as it was.
    expect(
      s.prepare("SELECT name FROM sqlite_master WHERE name IN ('fixes', 'problems')").all()
    ).toEqual([{ name: 'problems' }])
    expect(
      s
        .prepare(
          'SELECT id, title, error_text, cause, context, resolved, created_at, updated_at, deleted_at FROM problems ORDER BY id'
        )
        .all()
    ).toEqual([
      {
        id: 'p1',
        title: 'Hydration mismatch',
        error_text: 'boom',
        cause: 'кеш',
        context: 'Vite',
        resolved: 1,
        created_at: 1,
        updated_at: 2,
        deleted_at: null
      },
      {
        id: 'p2',
        title: 'Шукаю рішення',
        error_text: 'boom',
        cause: 'кеш',
        context: 'Vite',
        resolved: 0,
        created_at: 1,
        updated_at: 2,
        deleted_at: null
      },
      {
        id: 'p3',
        title: 'У кошику',
        error_text: 'boom',
        cause: 'кеш',
        context: 'Vite',
        resolved: 0,
        created_at: 1,
        updated_at: 2,
        deleted_at: 5
      }
    ])

    // No old type and no old link anywhere.
    for (const [table, col] of [
      ['entity_tags', 'entity_type'],
      ['entity_links', 'from_type'],
      ['entity_links', 'to_type'],
      ['pins', 'entity_type'],
      ['attachments', 'entity_type'],
      ['time_records', 'entity_type'],
      ['search_index', 'entity_type']
    ])
      expect(count(s, `SELECT count(*) AS c FROM ${table} WHERE ${col} = 'fix'`)).toBe(0)
    const fixed = LINK.replace('vault:fix/', 'vault:problem/')
    expect(s.prepare("SELECT body, updated_at FROM notes WHERE id = 'n1'").get()).toEqual({
      body: fixed,
      updated_at: 7
    })
    expect(s.prepare("SELECT solution FROM problems WHERE id = 'p2'").get()).toEqual({
      solution: fixed
    })
    const week = s
      .prepare("SELECT snapshot, summary FROM weekly_reviews WHERE id = 'w1'")
      .get() as {
      snapshot: string
      summary: string
    }
    expect(week.summary).toBe(fixed)
    expect(JSON.parse(week.snapshot)).toEqual({
      done: [{ type: 'problem', id: 'p1', title: 'Hydration mismatch' }],
      pending: [
        {
          title: 'x',
          items: [{ type: 'problem', id: 'p2', title: 'y', route: '/problems?open=p2' }]
        }
      ]
    })

    // Through the modules: the record with its tag, links both ways, the favorite, the trash, the search.
    const k = new KnowledgeModule(v.m)
    for (const d of k.descriptors) v.registry.register(d)
    const problems = k.problemsApi()
    expect((await problems.get('p1'))?.tags.map((t) => t.id)).toEqual(['t1'])
    expect((await problems.list({})).map((p) => p.id).sort()).toEqual(['p1', 'p2'])
    expect(v.links.list({ type: 'problem', id: 'p1' }).map((l) => l.id)).toEqual(['n1'])
    expect(v.links.list({ type: 'problem', id: 'p2' }).map((l) => l.id)).toEqual(['n1'])
    const pins = new PinService(v.db, v.registry)
    expect(pins.state({ type: 'problem', id: 'p1' }).favorite).toBe(true)
    expect(v.trash.list().map((t) => `${t.type}:${t.id}`)).toContain('problem:p3')
    expect(v.search.query({ text: 'Hydration' }).map((h) => `${h.type}:${h.id}`)).toContain(
      'problem:p1'
    )

    expect(s.pragma('integrity_check', { simple: true })).toBe('ok')
    expect(s.pragma('foreign_key_check')).toEqual([])
  })

  it('keeps a copy of the old database before it runs', () => {
    const file = oldDatabase('0035', fillOld)
    const backups = join(v.dir, 'backups')
    const db = new DbContext(file, MIGRATIONS, backups, '0.1.0-beta.111')
    db.open()
    db.close()
    const copies = readdirSync(backups).filter((f) => f.startsWith('pre-update-0.1.0-beta.111-'))
    expect(copies).toHaveLength(1)
    const copy = new Database(join(backups, copies[0]), { readonly: true })
    try {
      expect(count(copy, 'SELECT count(*) AS c FROM fixes')).toBe(3)
      expect(count(copy, "SELECT count(*) AS c FROM entity_tags WHERE entity_type = 'fix'")).toBe(1)
    } finally {
      copy.close()
    }
  })
})
