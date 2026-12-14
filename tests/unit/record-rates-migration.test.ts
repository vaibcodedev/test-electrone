/**
 * Migration 0034 for contract income and the rest of a month: on a database of the previous version the paid stages,
 * withdrawals and regular payments' marks keep every value (the fee fixed in 0030 included), every month sums the same
 * per currency, and the stages wait for their rate apart (the migration never goes to the network).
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
/** `month` — 0-based, as Date takes it: 9 is October. */
const at = (month: number, day: number): number => new Date(2026, month, day, 12).getTime()

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

/** A database migrated up to (not including) `tag`, filled by `fill`, then opened by this version. */
function upgradeFrom(tag: string, fill: (db: DbContext) => void): unknown {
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
  const was = dump(before)
  before.close()
  v.db.close()
  copyFileSync(file, join(v.dir, 'vault.db'))
  v.db.open()
  return was
}

const dump = (db: DbContext): unknown => [
  db.sqlite
    .prepare('SELECT id, amount, currency, status, paid_at, fee_percent FROM payments ORDER BY id')
    .all(),
  db.sqlite
    .prepare('SELECT id, amount, fee, rate, received, currency, at FROM withdrawals ORDER BY id')
    .all(),
  db.sqlite.prepare('SELECT id, amount, currency, at, client_paid FROM expenses ORDER BY id').all()
]

describe('migration 0034: paid stages, withdrawals and marks', () => {
  it('keeps every value and every month sum; the stages wait for their rate', async () => {
    const was = upgradeFrom('0034', (db) => {
      const s = db.sqlite
      s.prepare(
        `INSERT INTO platforms (id, name, currency, default_fee_percent, created_at, updated_at)
         VALUES ('up', 'Upwork', 'USD', 10, 0, 0)`
      ).run()
      s.prepare(
        `INSERT INTO projects (id, title, platform_id, currency, created_at, updated_at)
         VALUES ('p', 'Сайт', 'up', 'USD', 0, 0)`
      ).run()
      const pay = s.prepare(
        `INSERT INTO payments (id, project_id, amount, currency, status, paid_at, fee_percent, created_at)
         VALUES (?, 'p', ?, 'USD', ?, ?, ?, 0)`
      )
      for (const m of [9, 10]) {
        pay.run(`paid-${m}`, 200, 'paid', at(m, 3), 15)
        pay.run(`open-${m}`, 50, 'expected', null, null)
      }
      s.prepare(
        `INSERT INTO withdrawals (id, platform_id, amount, currency, fee, rate, received_currency, received, at, created_at)
         VALUES ('w', 'up', 100, 'USD', 2, 41, 'UAH', 4018, ?, 0)`
      ).run(at(10, 20))
      s.prepare(
        `INSERT INTO subscriptions (id, title, amount, currency, own_expense, created_at, updated_at)
         VALUES ('sub', 'Сервер клієнта', 30, 'USD', 0, 0, 0)`
      ).run()
      s.prepare(
        `INSERT INTO expenses (id, title, amount, currency, category, at, subscription_id, regular_month, client_paid, note, created_at)
         VALUES ('mark', 'Сервер клієнта', 30, 'USD', 'subscription', ?, 'sub', '2026-11', 1, '', 0)`
      ).run(at(10, 5))
    })
    expect(dump(v.db)).toEqual(was)
    expect(
      v.db.sqlite.prepare('SELECT DISTINCT rate_to_base AS r, rate_base AS b FROM payments').all()
    ).toEqual([{ r: null, b: null }])

    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
    const api = fin.api()
    for (const m of [9, 10]) {
      const r = await api.month({ month: monthKey(at(m, 1)) })
      // 200 at the 15 % fixed when it was paid, whatever the platform's fee is now.
      expect(r.net).toEqual({ USD: 170 })
      expect(r.expenses).toEqual({})
      // No rate yet: in the base it waits apart, never as 0.
      expect(r.inBase.income).toMatchObject({ total: 0, pending: { USD: 170 } })
    }
    const nov = await api.month({ month: '2026-11' })
    expect(nov.withdrawalFees).toEqual({ USD: 2 })
    // The withdrawal into the base has its own rate: its fee needs no day.
    expect(nov.inBase.spent).toMatchObject({ total: 82, pending: {} })
    // The client's mark asks for no rate; the stages ask for their days.
    expect(fin.recordRates.neededDays(fin.book())).toEqual(['2026-11-03', '2026-10-03'])
  })
})
