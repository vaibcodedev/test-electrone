/**
 * Migration 0032 (cards.completed_by_column) on a database of the previous version: every completion date stays as it
 * was, and unmaking a «Готово» column afterwards reopens none of the cards that were closed before the update.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

type Row = { id: string; at: number | null; flag: number }

describe('migration 0032: a card closed by its column is marked', () => {
  it('keeps every completion date; unmaking «Готово» later reopens none of the old cards', async () => {
    const old = join(v.dir, 'old-migrations')
    cpSync(MIGRATIONS, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0032')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    before.sqlite
      .prepare(`INSERT INTO boards (id, title, created_at, updated_at) VALUES ('b', 'Дошка', 0, 0)`)
      .run()
    const col = before.sqlite.prepare(
      `INSERT INTO board_columns (id, board_id, title, is_done, position) VALUES (?, 'b', ?, ?, ?)`
    )
    col.run('todo', 'Беклог', 0, 0)
    col.run('done', 'Готово', 1, 1)
    const card = before.sqlite.prepare(
      `INSERT INTO cards (id, board_id, column_id, title, position, completed_at, created_at, updated_at)
       VALUES (?, 'b', ?, ?, ?, ?, 0, 0)`
    )
    card.run('open', 'todo', 'Відкрита', 1, null)
    card.run('closed-1', 'done', 'Закрита давно', 1, 1000)
    card.run('closed-2', 'done', 'Закрита вчора', 2, 2000)
    before.close()

    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()
    const rows = (): Row[] =>
      v.db.sqlite
        .prepare(
          'SELECT id, completed_at AS at, completed_by_column AS flag FROM cards ORDER BY id'
        )
        .all() as Row[]
    expect(rows()).toEqual([
      { id: 'closed-1', at: 1000, flag: 0 },
      { id: 'closed-2', at: 2000, flag: 0 },
      { id: 'open', at: null, flag: 0 }
    ])

    await v.api.boards.updateColumn({ id: 'done', patch: { isDone: false } })
    expect(rows().map((r) => r.at)).toEqual([1000, 2000, null])
  })
})
