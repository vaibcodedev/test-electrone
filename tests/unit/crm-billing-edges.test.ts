/**
 * Money of projects at its edges: the platform fee rounded per payment (`afterFee`), the fee kept through «Оплачено»
 * → «Очікується» → «Оплачено», retainer months from a 29 February start, a «Ретейнер до» in the past, a potential
 * project, and two pauses one after another. The clock is a fake one where it matters.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { afterFee } from '@shared/domain/crm'
import { monthsBilled, pauseChange } from '@main/domains/crm/shared'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()

describe('afterFee', () => {
  it('the fee is rounded to kopecks per payment, the net is what is left', () => {
    expect(afterFee(100, 10)).toEqual({ fee: 10, net: 90 })
    expect(afterFee(33.33, 15)).toEqual({ fee: 5, net: 28.33 })
    expect(afterFee(0.01, 50)).toEqual({ fee: 0.01, net: 0 })
    expect(afterFee(19.99, 3.5)).toEqual({ fee: 0.7, net: 19.29 })
  })

  it('no fee, or a fee of the whole sum', () => {
    expect(afterFee(123.45, 0)).toEqual({ fee: 0, net: 123.45 })
    expect(afterFee(123.45, 100)).toEqual({ fee: 123.45, net: 0 })
    expect(afterFee(0, 20)).toEqual({ fee: 0, net: 0 })
  })

  it('fee + net is always the amount (in kopecks), to the kopeck', () => {
    for (const amount of [0.01, 0.99, 1.05, 12.34, 999.99, 123456.78])
      for (const pct of [0, 1, 2.5, 10, 13.7, 20, 33.3, 99]) {
        const { fee, net } = afterFee(amount, pct)
        expect(Math.round((fee + net) * 100)).toBe(Math.round(amount * 100))
      }
  })
})

describe('monthsBilled: the edges', () => {
  it('started on 29 February: the 29th in months that have it, the last day in a common February', () => {
    const feb29 = at(2028, 2, 29)
    expect(monthsBilled(feb29, null, 'active', at(2028, 3, 28))).toBe(1)
    expect(monthsBilled(feb29, null, 'active', at(2028, 3, 29))).toBe(2)
    expect(monthsBilled(feb29, null, 'active', at(2029, 2, 27))).toBe(12)
    expect(monthsBilled(feb29, null, 'active', at(2029, 2, 28))).toBe(13)
  })

  it('«Ретейнер до» in the past caps the months, whatever the status', () => {
    const start = at(2026, 1, 10)
    const until = at(2026, 4, 9)
    for (const status of ['active', 'done', 'cancelled'])
      expect(monthsBilled(start, until, status, at(2026, 12, 1), at(2026, 12, 1))).toBe(3)
  })

  it('a potential project («lead») and a start ahead bill nothing', () => {
    expect(monthsBilled(at(2026, 1, 1), null, 'lead', at(2026, 12, 1))).toBe(0)
    expect(monthsBilled(at(2026, 6, 1), null, 'active', at(2026, 5, 31))).toBe(0)
  })

  it('a pause longer than all the active time bills nothing', () => {
    const pauses = { pausedAt: null, pausedDays: 400 }
    expect(
      monthsBilled(at(2026, 1, 1), null, 'active', at(2026, 12, 1), at(2026, 12, 1), pauses)
    ).toBe(0)
  })
})

describe('pauseChange: the edges', () => {
  it('a pause across the end of DST is whole calendar days (20 → 30 October = 10)', () => {
    const prev = {
      status: 'paused',
      pausedAt: at(2026, 10, 20, 9),
      pausedDays: 0,
      updatedAt: at(2026, 10, 20, 9)
    }
    expect(
      pauseChange(
        prev,
        { status: 'active', start: at(2026, 1, 1), dueAt: null },
        at(2026, 10, 30, 9)
      )
    ).toEqual({ pausedAt: null, pausedDays: 10 })
  })

  it('a second pause adds its days to the first', () => {
    const prev = {
      status: 'paused',
      pausedAt: at(2026, 6, 1),
      pausedDays: 7,
      updatedAt: at(2026, 6, 1)
    }
    expect(
      pauseChange(prev, { status: 'active', start: at(2026, 1, 1), dueAt: null }, at(2026, 6, 15))
    ).toEqual({ pausedAt: null, pausedDays: 21 })
  })

  it('paused and back the same day: no paused days', () => {
    const prev = { status: 'paused', pausedAt: at(2026, 6, 1, 9), pausedDays: 0, updatedAt: 0 }
    expect(
      pauseChange(
        prev,
        { status: 'active', start: at(2026, 1, 1), dueAt: null },
        at(2026, 6, 1, 18)
      )
    ).toEqual({ pausedAt: null, pausedDays: 0 })
  })

  it('a new project created paused: the moment is stamped; created active — nothing', () => {
    expect(pauseChange(null, { status: 'paused', start: 0, dueAt: null }, 123)).toEqual({
      pausedAt: 123
    })
    expect(pauseChange(null, { status: 'active', start: 0, dueAt: null }, 123)).toEqual({})
  })
})

describe('the fee of a stage through its statuses', () => {
  let v: Vault
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(2026, 12, 14))
    v = openVault()
  })
  afterEach(() => {
    vi.useRealTimers()
    v.close()
  })

  it('«Оплачено» → «Очікується» → a new platform fee → «Оплачено»: the fee it was paid with', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Сайт',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    const stage = await pay.create({
      projectId: p.id,
      amount: 100,
      currency: 'USD',
      status: 'paid',
      paidAt: at(2026, 12, 1)
    })
    await pay.update({ id: stage.id, patch: { status: 'expected' } })
    expect((await v.api.projects.get(p.id))!.netPaid).toEqual({})
    await v.api.platforms.update({ id: platform.id, patch: { defaultFeePercent: 20 } })
    const back = await pay.update({ id: stage.id, patch: { status: 'paid' } })
    expect(back.feePercent).toBe(10)
    expect(back.paidAt).toBe(at(2026, 12, 1))
    expect((await v.api.projects.get(p.id))!.netPaid).toEqual({ USD: 90 })
  })

  it('a stage created unpaid has no fee yet; it takes the one of the day it is paid', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Сайт',
      platformId: platform.id,
      billing: 'hourly',
      currency: 'USD'
    })
    const pay = v.crm.paymentsApi()
    const stage = await pay.create({ projectId: p.id, amount: 100, currency: 'USD' })
    expect(stage.feePercent).toBeNull()
    await v.api.platforms.update({ id: platform.id, patch: { defaultFeePercent: 5 } })
    expect((await pay.update({ id: stage.id, patch: { status: 'paid' } })).feePercent).toBe(5)
  })

  it('a project’s own fee of 0 wins over the platform’s', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork', defaultFeePercent: 10 })
    const p = await v.api.projects.create({
      title: 'Свій клієнт',
      platformId: platform.id,
      feePercent: 0,
      billing: 'hourly',
      currency: 'USD'
    })
    const stage = await v.crm
      .paymentsApi()
      .create({ projectId: p.id, amount: 100, currency: 'USD', status: 'paid' })
    expect(stage.feePercent).toBe(0)
    expect((await v.api.projects.get(p.id))!.netPaid).toEqual({ USD: 100 })
  })

  it('a paid date ahead of today is refused; the end of today is fine', async () => {
    const p = await v.api.projects.create({ title: 'Сайт', billing: 'hourly', currency: 'USD' })
    const pay = v.crm.paymentsApi()
    await expect(
      pay.create({
        projectId: p.id,
        amount: 1,
        currency: 'USD',
        status: 'paid',
        paidAt: at(2026, 12, 15, 0)
      })
    ).rejects.toThrow(/майбутньому/)
    const ok = await pay.create({
      projectId: p.id,
      amount: 1,
      currency: 'USD',
      status: 'paid',
      paidAt: new Date(2026, 11, 14, 23, 59).getTime()
    })
    expect(ok.status).toBe('paid')
  })
})
