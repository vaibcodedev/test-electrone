/**
 * Migration 0030 on a database of the previous version: every month's contract income and «Гроші на платформах» stay
 * the same (paid stages get the fee every sum used until now), goals get the currency they were counted in, and
 * vacancies with an offer get its date.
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

describe('migration 0030: fixed fees, goal currencies, offer dates', () => {
  it('keeps every month and platform balance; fills goals and offers', async () => {
    upgradeFrom('0030', (db) => {
      const s = db.sqlite
      s.prepare(
        `INSERT INTO platforms (id, name, currency, default_fee_percent, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 0)`
      ).run('up', 'Upwork', 'USD', 10)
      s.prepare(
        `INSERT INTO platforms (id, name, currency, default_fee_percent, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 0)`
      ).run('eu', 'Malt', 'EUR', 5)
      const project = s.prepare(
        `INSERT INTO projects (id, title, platform_id, fee_percent, currency, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'USD', 0, 0)`
      )
      project.run('own-fee', 'Свій відсоток', 'up', 20)
      project.run('platform-fee', 'Відсоток платформи', 'up', null)
      project.run('direct', 'Напряму', null, null)
      const pay = s.prepare(
        `INSERT INTO payments (id, project_id, amount, currency, status, paid_at, created_at)
         VALUES (?, ?, ?, 'USD', ?, ?, 0)`
      )
      for (const m of [9, 10]) {
        pay.run(`a-${m}`, 'own-fee', 100, 'paid', at(m, 3))
        pay.run(`b-${m}`, 'platform-fee', 100, 'paid', at(m, 4))
        pay.run(`c-${m}`, 'direct', 100, 'paid', at(m, 5))
        pay.run(`d-${m}`, 'platform-fee', 100, 'expected', null)
      }
      const goal = s.prepare(
        `INSERT INTO goals (id, metric, target, platform_id, created_at) VALUES (?, 'net_income', 100, ?, 0)`
      )
      goal.run('g-eu', 'eu')
      goal.run('g-all', null)
      const app = s.prepare(
        `INSERT INTO applications (id, title, status, closed_at, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?)`
      )
      app.run('offer', 'Офер', 'offer', null, 500)
      app.run('accepted', 'Прийнято', 'accepted', 700, 800)
      app.run('rejected', 'Відмова', 'rejected', 900, 900)
    })
    const fees = v.db.sqlite
      .prepare('SELECT id, fee_percent AS f FROM payments ORDER BY id')
      .all() as { id: string; f: number | null }[]
    expect(Object.fromEntries(fees.map((x) => [x.id, x.f]))).toEqual({
      'a-10': 20,
      'a-9': 20,
      'b-10': 10,
      'b-9': 10,
      'c-10': 0,
      'c-9': 0,
      'd-10': null,
      'd-9': null
    })
    // A fee changed after the migration no longer moves the past.
    v.db.sqlite.prepare(`UPDATE platforms SET default_fee_percent = 50`).run()
    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm)).api()
    for (const m of [9, 10]) {
      const report = await fin.month({ month: monthKey(at(m, 1)) })
      // Before: 80 (20 %) + 90 (10 %) + 100 (no platform).
      expect(report.net).toEqual({ USD: 270 })
    }
    const goals = v.db.sqlite.prepare('SELECT id, currency FROM goals ORDER BY id').all()
    expect(goals).toEqual([
      { id: 'g-all', currency: 'USD' },
      { id: 'g-eu', currency: 'EUR' }
    ])
    const offers = v.db.sqlite
      .prepare('SELECT id, offer_at AS o FROM applications ORDER BY id')
      .all()
    expect(offers).toEqual([
      { id: 'accepted', o: 700 },
      { id: 'offer', o: 500 },
      { id: 'rejected', o: null }
    ])
  })
})
