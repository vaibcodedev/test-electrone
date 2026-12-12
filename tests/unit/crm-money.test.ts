/**
 * Money of projects and clients across screens: payments in another currency are never converted and never lost
 * («Оплачено — ще немає оплат» with a EUR payment on a USD project), the progress stays in the project's currency, and
 * a fixed project's price is its value, not money received (platform «Контракти», goals).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FreelanceModule } from '@main/domains/freelance'
import { monthsBilled } from '@main/domains/crm/shared'
import { payments } from '@main/db/schema'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

const DAY = 24 * 60 * 60 * 1000

describe('project payments in several currencies', () => {
  it('keeps each currency apart: paid lists all, progress and «owed» stay in the project currency', async () => {
    const c = await v.api.clients.create({ name: 'Марта', currency: 'USD' })
    // A retainer (fixed stages must be in the project's currency): 800 USD for the month that has started.
    const p = await v.api.projects.create({
      title: 'Підтримка',
      clientId: c.id,
      status: 'active',
      billing: 'retainer',
      fixedPrice: 800,
      currency: 'USD',
      startAt: Date.now() - DAY
    })
    const pay = v.crm.paymentsApi()
    await pay.create({
      projectId: p.id,
      amount: 400,
      currency: 'EUR',
      status: 'paid',
      paidAt: Date.now()
    })

    // Only EUR so far: «Оплачено» is not empty, but nothing of the USD price is counted as paid.
    let s = (await v.api.projects.get(p.id))!
    expect(s.paid).toEqual({ EUR: 400 })
    expect(s.paidAmount).toBe(0)
    expect(s.outstandingAmount).toBe(800)

    await pay.create({
      projectId: p.id,
      amount: 200,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    s = (await v.api.projects.get(p.id))!
    expect(s.paid).toEqual({ EUR: 400, USD: 200 })
    expect(s.paidAmount).toBe(200)
    expect(s.outstandingAmount).toBe(600)

    // The client card, the client page and the CRM overview say the same per currency.
    const client = (await v.api.clients.get(c.id))!
    expect(client.paid).toEqual({ EUR: 400, USD: 200 })
    expect(client.outstanding).toEqual({ USD: 600 })
    const listed = (await v.api.clients.list({})).find((x) => x.id === c.id)!
    expect(listed.paid).toEqual(client.paid)
    const o = await v.api.projects.overview()
    expect(o.paidThisMonth).toEqual({ EUR: 400, USD: 200 })
    expect(o.outstanding).toEqual({ USD: 600 })
  })

  it('a client sums projects in other currencies too (outstanding by the project currency)', async () => {
    const c = await v.api.clients.create({ name: 'Ян', currency: 'USD' })
    const a = await v.api.projects.create({
      title: 'A',
      clientId: c.id,
      fixedPrice: 500,
      currency: 'USD'
    })
    const b = await v.api.projects.create({
      title: 'B',
      clientId: c.id,
      fixedPrice: 300,
      currency: 'EUR'
    })
    const pay = v.crm.paymentsApi()
    await pay.create({
      projectId: a.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    await pay.create({
      projectId: b.id,
      amount: 50,
      currency: 'EUR',
      status: 'paid',
      paidAt: Date.now()
    })
    await pay.create({ projectId: b.id, amount: 70, currency: 'EUR', dueAt: Date.now() - 2 * DAY })
    const client = (await v.api.clients.get(c.id))!
    expect(client.paid).toEqual({ USD: 100, EUR: 50 })
    expect(client.outstanding).toEqual({ USD: 400, EUR: 250 })
    expect(client).toMatchObject({ overduePayments: 1, overdue: { EUR: 70 } })
  })

  it('an overdue payment in another currency is counted, in its own currency', async () => {
    const p = await v.api.projects.create({
      title: 'API',
      billing: 'hourly',
      rate: 40,
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    await pay.create({ projectId: p.id, amount: 300, currency: 'UAH', dueAt: Date.now() - 3 * DAY })
    const s = (await v.api.projects.get(p.id))!
    expect(s).toMatchObject({ overduePayments: 1, overdue: { UAH: 300 } })
  })
})

describe('a fixed price is value, not money received', () => {
  it('«Вартість» is the price, «Оплачено» and «На руки» only what was paid (after the fee)', async () => {
    const freelance = new FreelanceModule(v.m, v.crm)
    const upwork = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Магазин',
      platformId: upwork.id,
      billing: 'fixed',
      fixedPrice: 800,
      currency: 'USD'
    })
    await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 400, currency: 'USD', status: 'paid', paidAt: Date.now() })
    await v.crm.paymentsApi().create({ projectId: p.id, amount: 400, currency: 'USD' })
    const [s] = await v.api.projects.list({ platformId: upwork.id })
    expect(s.earnedAmount).toBe(800)
    expect(s.paid).toEqual({ USD: 400 })
    expect(s.netPaid).toEqual({ USD: 360 })

    // A platform income goal counts money received after the fee — never the price.
    const goals = freelance.goalsApi()
    await goals.create({ metric: 'net_income', target: 1000, platformId: upwork.id })
    const [g] = await goals.progress()
    expect(g).toMatchObject({ current: 360, currency: 'USD' })
  })
})

describe('a finished project owes only what is still due', () => {
  afterEach(() => vi.useRealTimers())

  it('a retainer marked done or cancelled without an end date stops billing in the month it ended', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 10, 12))
    const p = await v.api.projects.create({
      title: 'Підтримка',
      status: 'active',
      billing: 'retainer',
      fixedPrice: 500,
      currency: 'USD',
      startAt: new Date(2026, 0, 5).getTime()
    })
    vi.setSystemTime(new Date(2026, 2, 15, 12))
    await v.api.projects.update({ id: p.id, patch: { status: 'done' } })
    // Months later: January–March were billed, nothing after it was finished.
    vi.setSystemTime(new Date(2026, 8, 1, 12))
    let s = (await v.api.projects.get(p.id))!
    expect(s.retainerMonths).toBe(3)
    expect(s.outstandingAmount).toBe(1500)
    await v.api.projects.update({ id: p.id, patch: { status: 'cancelled' } })
    s = (await v.api.projects.get(p.id))!
    expect(s.retainerMonths).toBe(3)
    // The end is the visible «Ретейнер до»: reopening keeps it until the person clears it.
    expect(s.dueAt).toBe(new Date(2026, 2, 15, 12).getTime())
    await v.api.projects.update({ id: p.id, patch: { status: 'active' } })
    expect((await v.api.projects.get(p.id))!.retainerMonths).toBe(3)
    await v.api.projects.update({ id: p.id, patch: { dueAt: null } })
    // Started on the 5th: on 1 September the ninth month has not begun yet.
    expect((await v.api.projects.get(p.id))!.retainerMonths).toBe(8)
  })

  it('one finished before the rule, without an end date, is billed up to its last change', () => {
    const start = new Date(2026, 0, 5).getTime()
    const changed = new Date(2026, 2, 15).getTime()
    const later = new Date(2026, 8, 1).getTime()
    expect(monthsBilled(start, null, 'done', later, changed)).toBe(3)
    expect(monthsBilled(start, null, 'cancelled', later, changed)).toBe(3)
    // Active goes on to today; paused without a stored moment of pausing stops at its last change.
    expect(monthsBilled(start, null, 'paused', later, changed)).toBe(3)
    expect(monthsBilled(start, null, 'active', later, changed)).toBe(8)
  })

  it('a retainer month is counted from its start day, not from the 1st', () => {
    const jan31 = new Date(2026, 0, 31).getTime()
    expect(monthsBilled(jan31, null, 'active', new Date(2026, 1, 1).getTime())).toBe(1)
    expect(monthsBilled(jan31, null, 'active', new Date(2026, 1, 27).getTime())).toBe(1)
    // February has no 31st: its last day starts the second month.
    expect(monthsBilled(jan31, null, 'active', new Date(2026, 1, 28).getTime())).toBe(2)
    expect(monthsBilled(jan31, null, 'active', new Date(2026, 2, 30).getTime())).toBe(2)
    expect(monthsBilled(jan31, null, 'active', new Date(2026, 2, 31).getTime())).toBe(3)
    // The start day itself is the first month.
    expect(monthsBilled(jan31, null, 'active', jan31)).toBe(1)
  })

  it('a cancelled fixed project waits only for its open stages, not the rest of the price', async () => {
    const p = await v.api.projects.create({
      title: 'Лендинг',
      billing: 'fixed',
      fixedPrice: 1000,
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    await pay.create({
      projectId: p.id,
      amount: 300,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    await pay.create({ projectId: p.id, amount: 200, currency: 'USD' })
    expect((await v.api.projects.get(p.id))!.outstandingAmount).toBe(700)
    await v.api.projects.update({ id: p.id, patch: { status: 'cancelled' } })
    expect((await v.api.projects.get(p.id))!.outstandingAmount).toBe(200)
  })
})

describe('«Оплачено цього місяця» in the CRM overview', () => {
  it('counts payments of this month only, not ones dated in a later month', async () => {
    const p = await v.api.projects.create({
      title: 'Сайт',
      billing: 'fixed',
      fixedPrice: 900,
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    const nextMonth = new Date()
    nextMonth.setMonth(nextMonth.getMonth() + 1, 2)
    await pay.create({
      projectId: p.id,
      amount: 300,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    // A paid date ahead is refused now; one already in the base (older versions took it) still waits for its month.
    await expect(
      pay.create({
        projectId: p.id,
        amount: 200,
        currency: 'USD',
        status: 'paid',
        paidAt: nextMonth.getTime()
      })
    ).rejects.toThrow('Дата оплати не може бути в майбутньому')
    v.db.orm
      .insert(payments)
      .values({
        id: 'ahead',
        projectId: p.id,
        amount: 200,
        currency: 'USD',
        status: 'paid',
        paidAt: nextMonth.getTime(),
        createdAt: Date.now()
      })
      .run()
    expect((await v.api.projects.overview()).paidThisMonth).toEqual({ USD: 300 })
  })
})

describe('the date a stage was paid', () => {
  it('is the one the person typed; leaving «Оплачено» keeps it for coming back', async () => {
    const p = await v.api.projects.create({ title: 'Сайт', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    const lastWeek = Date.now() - 7 * DAY
    const stage = await pay.create({
      projectId: p.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: lastWeek
    })
    expect(stage.paidAt).toBe(lastWeek)
    // A mis-click to «Очікується» and back: the date is still last week's, not today.
    const expected = await pay.update({ id: stage.id, patch: { status: 'expected' } })
    expect(expected.paidAt).toBe(lastWeek)
    const back = await pay.update({ id: stage.id, patch: { status: 'paid' } })
    expect(back.paidAt).toBe(lastWeek)
    // A new date counts the money in its month.
    const twoDays = Date.now() - 2 * DAY
    expect((await pay.update({ id: stage.id, patch: { paidAt: twoDays } })).paidAt).toBe(twoDays)
    await expect(
      pay.update({ id: stage.id, patch: { paidAt: Date.now() + 2 * DAY } })
    ).rejects.toThrow('Дата оплати не може бути в майбутньому')
  })

  it('a stage marked paid without a date gets today; a paid one never loses its date', async () => {
    const p = await v.api.projects.create({ title: 'Сайт', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    const stage = await pay.create({ projectId: p.id, amount: 100, currency: 'USD' })
    expect(stage.paidAt).toBeNull()
    const paid = await pay.update({ id: stage.id, patch: { status: 'paid' } })
    expect(paid.paidAt).toBeGreaterThan(Date.now() - DAY)
    const cleared = await pay.update({ id: stage.id, patch: { paidAt: null } })
    expect(cleared.paidAt).not.toBeNull()
  })

  it('a stage that is not paid never counts, whatever date it keeps', async () => {
    const { FinanceModule, monthKey } = await import('@main/domains/finance')
    const fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
    const p = await v.api.projects.create({ title: 'Сайт', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    const stage = await pay.create({
      projectId: p.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    const month = monthKey(Date.now())
    expect((await fin.api().month({ month })).gross).toEqual({ USD: 100 })
    await pay.update({ id: stage.id, patch: { status: 'invoiced' } })
    expect((await fin.api().month({ month })).gross).toEqual({})
    expect((await v.api.projects.overview()).paidThisMonth).toEqual({})
  })
})

describe('a payment stays in its project', () => {
  it('an update cannot move a stage into another project past its price', async () => {
    const a = await v.api.projects.create({
      title: 'A',
      billing: 'fixed',
      fixedPrice: 1000,
      currency: 'USD'
    })
    const b = await v.api.projects.create({
      title: 'B',
      billing: 'fixed',
      fixedPrice: 100,
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    const stage = await pay.create({ projectId: a.id, amount: 900, currency: 'USD' })
    const moved = await pay.update({
      id: stage.id,
      patch: { projectId: b.id, note: 'x' } as Parameters<typeof pay.update>[0]['patch']
    })
    expect(moved.projectId).toBe(a.id)
    expect(moved.note).toBe('x')
  })
})

describe('«На руки» after the fee is one number everywhere', () => {
  it('Фінанси, the project and an income goal agree to the kopeck', async () => {
    const { FinanceModule } = await import('@main/domains/finance')
    const freelance = new FreelanceModule(v.m, v.crm)
    const fin = new FinanceModule(v.m, freelance)
    const platform = await v.api.platforms.create({ name: 'Fiverr', defaultFeePercent: 15 })
    const p = await v.api.projects.create({
      title: 'Дрібні правки',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    for (let i = 0; i < 3; i++)
      await pay.create({
        projectId: p.id,
        amount: 0.1,
        currency: 'USD',
        status: 'paid',
        paidAt: Date.now()
      })
    const month = new Date()
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
    // 0,10 − 0,02 fee (15 % rounded to kopecks) = 0,08 per payment.
    expect((await fin.api().month({ month: key })).net).toEqual({ USD: 0.24 })
    expect((await v.api.projects.get(p.id))!.netPaid).toEqual({ USD: 0.24 })
    const goals = freelance.goalsApi()
    await goals.create({ metric: 'net_income', target: 1000, platformId: platform.id })
    const [g] = await goals.progress()
    expect(g).toMatchObject({ current: 0.24, currency: 'USD' })
  })
})

describe('the fee of a paid stage is fixed when it is paid', () => {
  it('a later change of the platform or project fee never rewrites past months or the platform balance', async () => {
    const { FinanceModule } = await import('@main/domains/finance')
    const freelance = new FreelanceModule(v.m, v.crm)
    const fin = new FinanceModule(v.m, freelance).api()
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Сайт',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    const first = await pay.create({
      projectId: p.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: Date.now()
    })
    expect(first.feePercent).toBe(10)
    const key = (): string => {
      const d = new Date()
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    }
    await v.api.platforms.update({ id: platform.id, patch: { defaultFeePercent: 20 } })
    await v.api.projects.update({ id: p.id, patch: { feePercent: 30 } })
    expect((await fin.month({ month: key() })).net).toEqual({ USD: 90 })
    expect((await v.api.projects.get(p.id))!.netPaid).toEqual({ USD: 90 })
    // A stage paid after the change takes the fee of that moment (the project's own 30 %).
    const later = await pay.create({ projectId: p.id, amount: 100, currency: 'USD' })
    await pay.update({ id: later.id, patch: { status: 'paid' } })
    expect((await fin.month({ month: key() })).net).toEqual({ USD: 160 })
    const balance = (await fin.overview()).platformBalances.find(
      (b) => b.platformId === platform.id
    )
    expect(balance?.balance).toBe(160)
  })

  it('a project in the trash keeps its income in the month and on the platform until deleted for good', async () => {
    const { FinanceModule } = await import('@main/domains/finance')
    const freelance = new FreelanceModule(v.m, v.crm)
    const fin = new FinanceModule(v.m, freelance).api()
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Сайт',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 100, currency: 'USD', status: 'paid', paidAt: Date.now() })
    await fin.createWithdrawal({
      platformId: platform.id,
      amount: 90,
      currency: 'USD',
      at: Date.now()
    })
    const balance = async (): Promise<number | undefined> =>
      (await fin.overview()).platformBalances.find((b) => b.platformId === platform.id)?.balance
    expect(await balance()).toBe(0)
    await v.api.projects.remove(p.id)
    // Never below zero: the money withdrawn came from this project.
    expect(await balance()).toBe(0)
    v.trash.purge({ type: 'project', id: p.id })
    expect(await balance()).toBe(-90)
  })
})

describe('a «Чистий дохід» goal counts only its own currency', () => {
  it('over all platforms: EUR stays EUR even when most money came in USD', async () => {
    const freelance = new FreelanceModule(v.m, v.crm)
    const p = await v.api.projects.create({ title: 'Сайт', billing: 'hourly', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    await pay.create({ projectId: p.id, amount: 500, currency: 'USD', status: 'paid' })
    await pay.create({ projectId: p.id, amount: 40, currency: 'EUR', status: 'paid' })
    const goals = freelance.goalsApi()
    await goals.create({ metric: 'net_income', target: 100, currency: 'EUR' })
    await goals.create({ metric: 'net_income', target: 100 })
    const list = await goals.progress()
    expect(list.map((g) => [g.currency, g.current])).toEqual([
      ['EUR', 40],
      ['USD', 500]
    ])
  })
})

describe('what a project owes and how it reads', () => {
  it('a potential («lead») fixed project owes nothing yet: only its open stages are awaited', async () => {
    const p = await v.api.projects.create({
      title: 'Може буде',
      status: 'lead',
      billing: 'fixed',
      fixedPrice: 3000,
      currency: 'USD'
    })
    expect((await v.api.projects.get(p.id))!.outstandingAmount).toBe(0)
    await v.crm.paymentsApi().create({ projectId: p.id, amount: 500, currency: 'USD' })
    expect((await v.api.projects.get(p.id))!.outstandingAmount).toBe(500)
    await v.api.projects.update({ id: p.id, patch: { status: 'active' } })
    expect((await v.api.projects.get(p.id))!.outstandingAmount).toBe(3000)
  })

  it('a stage is overdue only from the day after its term', async () => {
    const p = await v.api.projects.create({ title: 'Сайт', billing: 'hourly', currency: 'USD' })
    const today = new Date()
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
    const pay = v.crm.paymentsApi()
    const due = await pay.create({ projectId: p.id, amount: 10, currency: 'USD', dueAt: midnight })
    expect(due.overdue).toBe(false)
    const yesterday = await pay.create({
      projectId: p.id,
      amount: 10,
      currency: 'USD',
      dueAt: midnight - DAY
    })
    expect(yesterday.overdue).toBe(true)
  })

  it('a project of a client in the trash shows no client name', async () => {
    const c = await v.api.clients.create({ name: 'Acme' })
    const p = await v.api.projects.create({ title: 'Сайт', clientId: c.id, currency: 'USD' })
    expect((await v.api.projects.get(p.id))!.clientName).toBe('Acme')
    await v.api.clients.remove(c.id)
    expect((await v.api.projects.get(p.id))!.clientName).toBeNull()
  })

  it('a fixed project in progress rates from what was paid; a done one from its price', async () => {
    const p = await v.api.projects.create({
      title: 'Сайт',
      status: 'active',
      billing: 'fixed',
      fixedPrice: 1000,
      currency: 'USD'
    })
    v.db.sqlite
      .prepare(
        `INSERT INTO time_records (id, entity_type, entity_id, started_at, ended_at, minutes, billable, created_at)
         VALUES ('t1', 'project', ?, 0, 36000000, 600, 1, 0)`
      )
      .run(p.id)
    expect((await v.api.projects.get(p.id))!.effectiveRate).toBeNull()
    await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 300, currency: 'USD', status: 'paid' })
    expect((await v.api.projects.get(p.id))!.effectiveRate).toBe(30)
    await v.api.projects.update({ id: p.id, patch: { status: 'done' } })
    expect((await v.api.projects.get(p.id))!.effectiveRate).toBe(100)
  })
})

describe('a fixed price and its stages share one currency', () => {
  it('the project currency cannot move away from its live stages', async () => {
    const p = await v.api.projects.create({
      title: 'Сайт',
      billing: 'fixed',
      fixedPrice: 1000,
      currency: 'USD'
    })
    const stage = await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 500, currency: 'USD' })
    await expect(v.api.projects.update({ id: p.id, patch: { currency: 'EUR' } })).rejects.toThrow(
      /етапи в USD/
    )
    expect((await v.api.projects.get(p.id))!.currency).toBe('USD')
    // A cancelled stage no longer holds it.
    await v.crm.paymentsApi().update({ id: stage.id, patch: { status: 'cancelled' } })
    await v.api.projects.update({ id: p.id, patch: { currency: 'EUR' } })
    expect((await v.api.projects.get(p.id))!.currency).toBe('EUR')
  })
})

describe('a retainer’s end date in the calendar', () => {
  it('reads «Ретейнер до», not «Дедлайн»', async () => {
    const due = new Date(2026, 5, 30, 12).getTime()
    const r = await v.api.projects.create({
      title: 'Підтримка',
      billing: 'retainer',
      fixedPrice: 500,
      currency: 'USD',
      dueAt: due
    })
    const f = await v.api.projects.create({ title: 'Лендинг', billing: 'fixed', dueAt: due })
    const titles = v.crm
      .calendarFeed(due - DAY, due + DAY)
      .filter((i) => i.source === 'project')
      .map((i) => [i.ref.id, i.title])
    expect(titles).toEqual(
      expect.arrayContaining([
        [r.id, 'Ретейнер до: Підтримка'],
        [f.id, 'Дедлайн: Лендинг']
      ])
    )
  })
})
