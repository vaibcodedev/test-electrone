/**
 * Migration 0033 (`exchange_rates`) on a database of the previous version: the new table is empty and nothing that was
 * there changes; the plans' context carries the bank's rates in the base currency (none until the service writes them).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { ExchangeRateStore } from '@main/services/rates/store'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIGRATIONS = resolve('src/main/db/migrations')

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('migration 0033: exchange rates', () => {
  it('adds an empty table and leaves the withdrawals and plan settings as they were', () => {
    const old = join(v.dir, 'old-migrations')
    cpSync(MIGRATIONS, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0033')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    before.sqlite
      .prepare(
        `INSERT INTO withdrawals (id, amount, currency, fee, rate, received_currency, received, at, created_at)
         VALUES ('w', 1000, 'USD', 10, 41.2, 'UAH', 40788, 5, 5)`
      )
      .run()
    const dump = (db: DbContext): unknown => db.sqlite.prepare('SELECT * FROM withdrawals').all()
    const was = dump(before)
    before.close()

    v.db.close()
    copyFileSync(file, join(v.dir, 'vault.db'))
    v.db.open()
    expect(dump(v.db)).toEqual(was)
    expect(new ExchangeRateStore(v.db).all()).toEqual([])
  })

  it('the plans count with the bank’s rates in their base currency, none without them', async () => {
    const store = new ExchangeRateStore(v.db)
    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm), {
      autoRates: () => store.all()
    })
    expect((await fin.plans.api().context()).autoRates).toEqual([])
    store.put(
      [
        { currency: 'USD', sell: 40, buy: 42 },
        { currency: 'EUR', sell: 44, buy: 46 }
      ],
      'monobank',
      1000
    )
    expect((await fin.plans.api().context()).autoRates).toEqual([
      { currency: 'USD', sell: 40, buy: 42, source: 'monobank', at: 1000 },
      { currency: 'EUR', sell: 44, buy: 46, source: 'monobank', at: 1000 }
    ])
    await fin.plans.api().setAssumptions({ baseCurrency: 'USD' })
    const usd = (await fin.plans.api().context()).autoRates ?? []
    expect(usd.map((r) => r.currency)).toEqual(['EUR', 'UAH'])
    expect(usd[0].sell).toBeCloseTo(44 / 42, 6)
  })
})
