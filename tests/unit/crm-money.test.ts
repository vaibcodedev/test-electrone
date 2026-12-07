/**
 * Money of projects and clients across screens: payments in another currency are never converted and never lost
 * («Оплачено — ще немає оплат» with a EUR payment on a USD project), the progress stays in the project's currency, and
 * a fixed project's price is its value, not money received (platform «Контракти», goals).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FreelanceModule } from '@main/domains/freelance'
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
