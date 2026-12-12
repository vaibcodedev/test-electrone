/**
 * Weekly and daily regular incomes, and the «оплачено» mark of a regular payment, against the money: one record per
 * occurrence, marking again only changes the amount, unmarking removes only that occurrence, moving a record's date
 * neither doubles nor loses a sum. And migration 0025 for the records made before it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { DbContext } from '@main/db/client'
import { FinanceModule, monthKey } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { expenses, incomes } from '@main/db/schema'
import { nextBillingAt } from '@shared/domain/finance'
import { fmtMoney } from '@shared/money'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
})
afterEach(() => v.close())

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()
const records = (): (typeof incomes.$inferSelect)[] => v.db.orm.select().from(incomes).all()

describe('weekly regular income', () => {
  it('one row per Monday; each mark is its own income; marking again changes only the amount', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({
      title: 'Тиждень',
      amount: 1000,
      period: 'week',
      weekday: 1
    })
    const rows = await api.regularIncomeMonth({ month: '2026-03' })
    expect(rows.map((x) => x.key)).toEqual([
      '2026-03-02',
      '2026-03-09',
      '2026-03-16',
      '2026-03-23',
      '2026-03-30'
    ])
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-09', received: true })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-09', received: true })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-16', received: true })
    await api.setRegularIncomeReceived({
      id: r.id,
      key: '2026-03-16',
      received: true,
      amount: 1200
    })
    expect(records().map((i) => [i.regularKey, i.amount, i.at])).toEqual(
      expect.arrayContaining([
        ['2026-03-09', 1000, at(2026, 3, 9)],
        ['2026-03-16', 1200, at(2026, 3, 16)]
      ])
    )
    expect(records()).toHaveLength(2)
    const report = await api.month({ month: '2026-03' })
    expect(report.otherIncome).toEqual({ UAH: 2200 })
    // March 2026 is past: every Monday counts toward «не позначено».
    expect([report.regularIncomeDue, report.regularIncomeReceived]).toEqual([5, 2])

    // Unmarking one occurrence leaves the other.
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-09', received: false })
    expect(records().map((i) => i.regularKey)).toEqual(['2026-03-16'])
  })

  it('a received record moved to another month stays its occurrence: no second mark, no gap', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({
      title: 'П’ятниця',
      amount: 500,
      period: 'week',
      weekday: 5
    })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-27', received: true })
    const [got] = records()
    await api.updateIncome({ id: got.id, patch: { at: at(2026, 4, 2) } })
    const march = (await api.regularIncomeMonth({ month: '2026-03' })).find(
      (x) => x.key === '2026-03-27'
    )
    expect(march).toMatchObject({ incomeId: got.id, receivedAt: at(2026, 4, 2) })
    // April's Fridays are not received by it.
    const april = await api.regularIncomeMonth({ month: '2026-04' })
    expect(april.filter((x) => x.incomeId)).toEqual([])
    // Marking March's Friday again changes nothing; the money is counted once, in the month of its date.
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-27', received: true })
    expect(records()).toHaveLength(1)
    expect((await api.month({ month: '2026-03' })).otherIncome).toEqual({})
    expect((await api.month({ month: '2026-04' })).otherIncome).toEqual({ UAH: 500 })
  })

  it('a day the schedule doesn’t have is refused; a changed weekday keeps the old mark listed', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({
      title: 'Понеділок',
      amount: 100,
      period: 'week',
      weekday: 1
    })
    await expect(
      api.setRegularIncomeReceived({ id: r.id, key: '2026-03-10', received: true })
    ).rejects.toThrow(/не очікується/)
    await expect(
      api.setRegularIncomeReceived({ id: r.id, key: '2026-03', received: true })
    ).rejects.toThrow(/не очікується/)
    await expect(
      api.setRegularIncomeReceived({ id: r.id, key: '2026-3-9', received: true })
    ).rejects.toThrow()
    expect(records()).toEqual([])

    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-09', received: true })
    await api.updateRegularIncome({ id: r.id, patch: { weekday: 3 } })
    const rows = await api.regularIncomeMonth({ month: '2026-03' })
    // Four Wednesdays, none received, plus Monday the 9th as it was received — it can still be unmarked.
    expect(rows.map((x) => [x.key, !!x.incomeId])).toEqual([
      ['2026-03-04', false],
      ['2026-03-09', true],
      ['2026-03-11', false],
      ['2026-03-18', false],
      ['2026-03-25', false]
    ])
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03-09', received: false })
    expect(records()).toEqual([])
  })

  it('a monthly income switched to weekly keeps its month mark; monthly ones still go by the month', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({ title: 'Зарплата', amount: 30000, day: 5 })
    await api.setRegularIncomeReceived({ id: r.id, key: '2026-03', received: true })
    // The day changed after the mark: still received for March (the key is the month, not the day).
    await api.updateRegularIncome({ id: r.id, patch: { day: 20 } })
    const [row] = await api.regularIncomeMonth({ month: '2026-03' })
    expect(row).toMatchObject({ key: '2026-03', incomeId: records()[0].id })
    await api.updateRegularIncome({ id: r.id, patch: { period: 'week', weekday: 1 } })
    const rows = await api.regularIncomeMonth({ month: '2026-03' })
    expect(rows).toHaveLength(6)
    expect(rows.filter((x) => x.incomeId).map((x) => x.key)).toEqual(['2026-03'])
  })
})

describe('daily regular income', () => {
  it('every weekday of the month; the month report counts only the days up to today', async () => {
    const api = fin.api()
    const r = await api.createRegularIncome({
      title: 'Зміна',
      amount: 800,
      period: 'day',
      weekdaysOnly: true
    })
    expect(await api.regularIncomeMonth({ month: '2026-03' })).toHaveLength(22)
    for (const key of ['2026-03-02', '2026-03-03', '2026-03-04'])
      await api.setRegularIncomeReceived({ id: r.id, key, received: true })
    expect((await api.month({ month: '2026-03' })).otherIncome).toEqual({ UAH: 2400 })
    // A month far ahead expects nothing yet as «не позначено».
    expect((await api.month({ month: '2099-03' })).regularIncomeDue).toBe(0)
    await expect(
      api.setRegularIncomeReceived({ id: r.id, key: '2026-03-07', received: true })
    ).rejects.toThrow(/не очікується/)
  })
})

describe('regular payment «оплачено»', () => {
  it('is the month it was marked for: moving the date moves neither the mark nor the other month’s', async () => {
    const api = fin.api()
    const sub = await api.createSubscription({
      title: 'Оренда',
      amount: 15000,
      currency: 'UAH',
      billingDay: 28
    })
    await api.setSubscriptionPaid({ id: sub.id, month: '2026-03', paid: true })
    const [march] = await api.subscriptionMonth({ month: '2026-03' })
    // Paid late, on 2 April: the date moves, March stays paid and April is not.
    await api.updateExpense({ id: march.expenseId!, patch: { at: at(2026, 4, 2) } })
    expect((await api.subscriptionMonth({ month: '2026-03' }))[0].expenseId).toBe(march.expenseId)
    expect((await api.subscriptionMonth({ month: '2026-04' }))[0].expenseId).toBeNull()
    // April's own payment is a second expense, not a replacement.
    await api.setSubscriptionPaid({ id: sub.id, month: '2026-04', paid: true })
    const all = (): (typeof expenses.$inferSelect)[] => v.db.orm.select().from(expenses).all()
    expect(
      all()
        .map((e) => e.regularMonth)
        .sort()
    ).toEqual(['2026-03', '2026-04'])
    // Unmarking April removes April's only — the March payment dated in April stays.
    await api.setSubscriptionPaid({ id: sub.id, month: '2026-04', paid: false })
    expect(all().map((e) => e.id)).toEqual([march.expenseId])
    expect((await api.month({ month: '2026-04' })).expenses).toEqual({ UAH: 15000 })
    expect((await api.month({ month: '2026-03' })).subscriptionsPaid).toBe(1)
  })

  it('an expense linked by hand pays the month of its date; unlinking clears it', async () => {
    const api = fin.api()
    const sub = await api.createSubscription({ title: 'Телефон', amount: 300, currency: 'UAH' })
    const e = await api.createExpense({
      title: 'Телефон',
      amount: 300,
      currency: 'UAH',
      at: at(2026, 3, 10),
      subscriptionId: sub.id
    })
    expect(e.regularMonth).toBe('2026-03')
    expect((await api.subscriptionMonth({ month: '2026-03' }))[0].expenseId).toBe(e.id)
    const moved = await api.updateExpense({ id: e.id, patch: { at: at(2026, 5, 1) } })
    expect(moved.regularMonth).toBe('2026-03')
    const unlinked = await api.updateExpense({ id: e.id, patch: { subscriptionId: null } })
    expect(unlinked.regularMonth).toBeNull()
  })
})

describe('the calendar title of a regular payment', () => {
  it('writes the sum as «Фінанси» do (fmtMoney), not «15000 UAH»', async () => {
    await fin.api().createSubscription({
      title: 'Оренда',
      amount: 15000,
      currency: 'UAH',
      billingDay: 5,
      startedAt: at(2026, 1, 1)
    })
    const [item] = fin.calendarFeed(at(2026, 3, 1), at(2026, 3, 31))
    // The currency word comes from the ICU of the runtime (Electron writes «грн»): the same call as the renderer's.
    expect(item.title).toBe(`Платіж: Оренда · ${fmtMoney(15000, 'UAH')}`)
    expect(item.title).not.toContain('15000')
  })
})

describe('a regular payment that started in the middle of a month', () => {
  it('is first due the month after when its day was before the start: the list, the calendar, the next date', async () => {
    const api = fin.api()
    const sub = await api.createSubscription({
      title: 'Хостинг',
      amount: 10,
      currency: 'USD',
      billingDay: 5,
      startedAt: at(2026, 3, 20, 9)
    })
    // March: started on the 20th, its day (5th) already behind — not due, not overdue.
    expect(await api.subscriptionMonth({ month: '2026-03' })).toEqual([])
    expect((await api.month({ month: '2026-03' })).subscriptionsDue).toBe(0)
    const april = await api.subscriptionMonth({ month: '2026-04' })
    expect(april.map((x) => x.dueAt)).toEqual([at(2026, 4, 5)])
    const feed = fin.calendarFeed(at(2026, 3, 1, 0), at(2026, 4, 30, 23))
    expect(feed.filter((i) => i.source === 'subscription').map((i) => i.startAt)).toEqual([
      at(2026, 4, 5)
    ])
    expect(nextBillingAt({ ...sub, active: true }, at(2026, 3, 21))).toBe(at(2026, 4, 5))
    // Its day on or after the start: due that very month.
    await api.updateSubscription({ id: sub.id, patch: { billingDay: 25 } })
    expect((await api.subscriptionMonth({ month: '2026-03' })).map((x) => x.dueAt)).toEqual([
      at(2026, 3, 25)
    ])
  })
})

describe('migration 0025: occurrence keys for marks made before it', () => {
  it('copies the month of received incomes into the key, dates paid regular payments by their local month', async () => {
    v.db.close()
    const file = join(v.dir, 'vault.db')
    for (const f of [file, `${file}-wal`, `${file}-shm`]) rmSync(f, { force: true })
    const old = join(v.dir, 'old-migrations')
    cpSync(resolve('src/main/db/migrations'), old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0025')
    writeFileSync(journalFile, JSON.stringify(journal))
    const before = new DbContext(file, old)
    before.open()
    // Mid-month: SQLite's 'localtime' follows the OS zone, this suite pins TZ for Node only.
    const mid = at(2026, 4, 15)
    const inc = before.sqlite.prepare(
      'INSERT INTO incomes (id, title, amount, at, regular_id, regular_month, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, 1, 1)'
    )
    inc.run('r', 'Зарплата', mid, 'reg', '2026-03')
    inc.run('o', 'Подарунок', mid, null, null)
    const exp = before.sqlite.prepare(
      'INSERT INTO expenses (id, title, amount, at, subscription_id, created_at) VALUES (?, ?, 1, ?, ?, 1)'
    )
    exp.run('s', 'Оренда', mid, 'sub')
    exp.run('x', 'Кава', mid, null)
    before.sqlite
      .prepare(
        "INSERT INTO regular_incomes (id, title, amount, day, created_at, updated_at) VALUES ('reg', 'Зарплата', 1, 5, 1, 1)"
      )
      .run()
    before.close()
    v.db.open()
    const inc2 = v.db.orm.select().from(incomes).all()
    expect(Object.fromEntries(inc2.map((r) => [r.id, r.regularKey]))).toEqual({
      r: '2026-03',
      o: null
    })
    const exp2 = v.db.orm.select().from(expenses).all()
    expect(Object.fromEntries(exp2.map((r) => [r.id, r.regularMonth]))).toEqual({
      s: monthKey(mid),
      x: null
    })
    // The old template is monthly, and its March mark still shows.
    const [row] = await fin.api().regularIncomeMonth({ month: '2026-03' })
    expect(row).toMatchObject({ period: 'month', key: '2026-03', incomeId: 'r' })
  })
})

describe('«не позначено» on the month tiles', () => {
  it('counts only what has come: no payment or income whose day is ahead, no payment the client pays', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(2026, 5, 10))
    try {
      const api = fin.api()
      const start = at(2026, 1, 1)
      await api.createSubscription({
        title: 'Оренда',
        amount: 100,
        billingDay: 5,
        startedAt: start
      })
      await api.createSubscription({
        title: 'Хостинг',
        amount: 10,
        billingDay: 20,
        startedAt: start
      })
      await api.createSubscription({
        title: 'Сервер клієнта',
        amount: 50,
        billingDay: 3,
        startedAt: start,
        ownExpense: false
      })
      await api.createRegularIncome({ title: 'Аванс', amount: 1, day: 1, startedAt: start })
      const late = await api.createRegularIncome({
        title: 'Зарплата',
        amount: 1,
        day: 25,
        startedAt: start
      })
      // Received early: it counts as marked though its day is ahead.
      await api.setRegularIncomeReceived({ id: late.id, key: '2026-05', received: true })
      const may = await api.month({ month: '2026-05' })
      expect(may.subscriptionsDue - may.subscriptionsPaid).toBe(1)
      expect([may.regularIncomeDue, may.regularIncomeReceived]).toEqual([2, 1])
      // A past month: every day has come.
      const april = await api.month({ month: '2026-04' })
      expect(april.subscriptionsDue - april.subscriptionsPaid).toBe(2)
      expect(april.regularIncomeDue - april.regularIncomeReceived).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('switching a regular payment or income back on', () => {
  it('starts it today: the months it was off are not filled with «не позначено» again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(2026, 5, 10))
    try {
      const api = fin.api()
      const start = at(2026, 1, 1)
      const sub = await api.createSubscription({
        title: 'Оренда',
        amount: 100,
        billingDay: 5,
        startedAt: start
      })
      const inc = await api.createRegularIncome({
        title: 'Зарплата',
        amount: 1,
        day: 5,
        startedAt: start
      })
      await api.updateSubscription({ id: sub.id, patch: { active: false } })
      await api.updateRegularIncome({ id: inc.id, patch: { active: false } })
      expect(await api.subscriptionMonth({ month: '2026-03' })).toEqual([])
      await api.updateSubscription({ id: sub.id, patch: { active: true } })
      await api.updateRegularIncome({ id: inc.id, patch: { active: true } })
      // March stays as it was while it was off; May's day (5th) is behind today — the first is in June.
      expect(await api.subscriptionMonth({ month: '2026-03' })).toEqual([])
      expect(await api.regularIncomeMonth({ month: '2026-03' })).toEqual([])
      expect(await api.subscriptionMonth({ month: '2026-05' })).toEqual([])
      expect((await api.subscriptionMonth({ month: '2026-06' })).map((s) => s.id)).toEqual([sub.id])
      // A plain edit of an active one never moves its start.
      await api.updateSubscription({ id: sub.id, patch: { amount: 120 } })
      expect((await api.subscriptions()).find((s) => s.id === sub.id)!.startedAt).toBe(
        new Date(2026, 4, 10).getTime()
      )
    } finally {
      vi.useRealTimers()
    }
  })
})
