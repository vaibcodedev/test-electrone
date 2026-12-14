/**
 * The bank's rates on the phone: Vault sends only the currency and the two prices (not the source or when they were
 * fetched), none at all while rates are off; the withdrawal form takes the last real rate of the pair and otherwise
 * the bank's one, as the desktop's dialog does.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ExchangeRate } from '@shared/domain/exchange-rates'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { FORMS, type FormContext } from '../../src/mobile/model/forms'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeAll(async () => {
  s = await inboxSetup()
})
afterAll(() => s.close())

const RATES: ExchangeRate[] = [
  { currency: 'USD', sell: 41.5, buy: 42, source: 'nbu', fetchedAt: 1 },
  { currency: 'EUR', sell: 45, buy: 46, source: 'nbu', fetchedAt: 1 }
]

async function snapshotWith(rates: ExchangeRate[] | null): Promise<PhoneSnapshot> {
  const state = { enabled: true, available: true, rates: rates ?? [], error: null }
  return buildSnapshot(
    {
      ...s.api,
      pins: { refs: async () => [] },
      ...(rates ? { rates: { state: async () => state } } : {})
    } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't'
  )
}

describe('rates in the snapshot', () => {
  it('only the currency and its two prices', async () => {
    const snap = await snapshotWith(RATES)
    expect(snap.sections.income?.rates).toEqual([
      { currency: 'USD', sell: 41.5, buy: 42 },
      { currency: 'EUR', sell: 45, buy: 46 }
    ])
    expect(JSON.stringify(snap)).not.toContain('fetchedAt')
  })

  it('none while rates are off or there are none yet', async () => {
    expect((await snapshotWith([])).sections.income).not.toHaveProperty('rates')
    expect((await snapshotWith(null)).sections.income).not.toHaveProperty('rates')
  })
})

describe('the withdrawal form’s rate', () => {
  const ctxOf = (snap: PhoneSnapshot): FormContext => ({ snapshot: snap, now: s.clock.now })
  const earlier = (rate: number): object => ({
    id: `w${rate}`,
    platformId: null,
    platformName: null,
    amount: 10,
    currency: 'USD',
    fee: 0,
    rate,
    receivedCurrency: 'UAH',
    received: 10 * rate,
    method: '',
    at: s.clock.now,
    note: ''
  })
  const withWithdrawals = (snap: PhoneSnapshot, list: object[]): PhoneSnapshot =>
    ({
      ...snap,
      sections: { ...snap.sections, income: { ...snap.sections.income!, withdrawals: list } }
    }) as PhoneSnapshot

  it('the bank’s selling price of the currency when nothing was withdrawn yet', async () => {
    expect(FORMS['withdrawal.create'].initial(ctxOf(await snapshotWith(RATES))).rate).toBe(41.5)
    expect(FORMS['withdrawal.create'].initial(ctxOf(await snapshotWith(null))).rate).toBeNull()
  })

  it('the last real rate of the pair wins; 1 (the old default) is no rate', async () => {
    const snap = await snapshotWith(RATES)
    const form = FORMS['withdrawal.create']
    expect(form.initial(ctxOf(withWithdrawals(snap, [earlier(40)]))).rate).toBe(40)
    expect(form.initial(ctxOf(withWithdrawals(snap, [earlier(1)]))).rate).toBe(41.5)
  })

  it('another currency takes its own rate; one currency keeps the rate as typed', async () => {
    const ctx = ctxOf(await snapshotWith(RATES))
    const form = FORMS['withdrawal.create']
    const draft = form.initial(ctx)
    expect(form.derive!('currency', { ...draft, currency: 'EUR' }, ctx).rate).toBe(45)
    const same = form.derive!(
      'receivedCurrency',
      { ...draft, receivedCurrency: 'USD', rate: 7 },
      ctx
    )
    expect(same.rate).toBe(7)
  })
})
