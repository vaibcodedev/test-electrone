/**
 * Migration 0029 (expenses.client_paid) on a database of the previous version: every month sums the same expenses
 * before and after — the marks of a payment the client pays now stay out, my marks and plain expenses stay in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { FinanceModule, monthKey } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')
const at = (month: number, day: number): number => new Date(2026, month, day, 12).getTime()

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('migration 0029: whose money a mark is moves onto the mark', () => {
  it('keeps every month sum; the client’s marks are flagged, mine are not', async () => {
    const old = join(v.dir, 'old-migrations')
    cpSync(MIGRATIONS, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0029')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    const sub = before.sqlite.prepare(
      `INSERT INTO subscriptions (id, title, amount, currency, own_expense, created_at, updated_at)
       VALUES (?, ?, ?, 'USD', ?, 0, 0)`
    )
    sub.run('mine', 'Claude', 20, 1)
    sub.run('theirs', 'Сервер клієнта', 50, 0)
    const exp = before.sqlite.prepare(
      `INSERT INTO expenses (id, title, amount, currency, category, at, subscription_id, regular_month, note, created_at)
       VALUES (?, ?, ?, 'USD', 'subscription', ?, ?, ?, '', 0)`
    )
    for (const m of [9, 10]) {
      const key = monthKey(at(m, 1))
      exp.run(`mine-${m}`, 'Claude', 20, at(m, 5), 'mine', key)
      exp.run(`theirs-${m}`, 'Сервер клієнта', 50, at(m, 5), 'theirs', key)
      exp.run(`plain-${m}`, 'Кава', 3, at(m, 7), null, null)
      // A mark whose payment is gone (deleted before the fix): it counted as mine and still does.
      exp.run(`orphan-${m}`, 'Старий', 7, at(m, 9), 'gone', key)
    }
    before.close()

    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()
    const flags = v.db.sqlite
      .prepare('SELECT id, client_paid AS c FROM expenses ORDER BY id')
      .all() as { id: string; c: number }[]
    expect(flags.filter((f) => f.c).map((f) => f.id)).toEqual(['theirs-10', 'theirs-9'])

    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm)).api()
    for (const m of [9, 10]) {
      const report = await fin.month({ month: monthKey(at(m, 1)) })
      // Before: 20 (mine) + 3 (plain) + 7 (orphan); the client's 50 — never.
      expect(report.expenses).toEqual({ USD: 30 })
    }
  })
})
