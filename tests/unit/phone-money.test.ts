/**
 * More of Фінанси on the phone, end to end on a real database: a regular payment added (from today, never earlier) and
 * changed (refused when the computer changed it since), a withdrawal from a platform (the desktop dialog's rules), the
 * debt history entries besides «Погашення»; Vault's snapshot of withdrawals, platform balances, «На життя» and a debt's
 * history; the phone's month views and the totals with entries waiting for Vault.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { phoneOpSchema, type PhoneOp } from '@shared/domain/phone/ops'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import { PLATFORM_DIRECT } from '@main/services/phone/inbox/apply-money'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
import {
  buildOp,
  fieldErrors,
  FORMS,
  hintOf,
  visibleFields,
  type FormContext
} from '../../src/mobile/model/forms'
import { withPendingMoney } from '../../src/mobile/model/pending-money'
import { recordActions } from '../../src/mobile/model/record-actions'
import { findEntry, sectionView, sectionViews } from '../../src/mobile/model/sections'
import {
  SAMPLE_GROCERIES,
  SAMPLE_INTEREST,
  SAMPLE_MORE_SNAPSHOT,
  SAMPLE_WITHDRAWAL
} from '../../src/mobile/model/story-samples-more'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

type Op = Parameters<InboxSetup['send']>[0]

async function run(op: Op): Promise<{ state?: string; message?: string | null }> {
  const id = await s.send(op)
  await s.take()
  const row = s.ledger.get(id)
  return { state: row?.state, message: row?.message }
}

async function applied(op: Op): Promise<void> {
  const r = await run(op)
  expect(r.state, `${op.type}: ${r.message}`).toBe('applied')
}

const snapshotNow = (): Promise<PhoneSnapshot> =>
  buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms: [], edits: true }
  )

/** The clock is 11 December 2026. */
const DEC = '2026-12'
const plain = (t: string | undefined): string => (t ?? '').replace(/[\u00a0\u202f]/g, ' ')

describe('a regular payment from the phone', () => {
  it('starts on the day it is added: a billing day gone this month is next month’s', async () => {
    const spec = FORMS['subscription.create']
    const ctx: FormContext = { snapshot: { sections: {} } as PhoneSnapshot, now: s.clock.now }
    const draft = {
      ...spec.initial(ctx),
      title: 'Оренда',
      amount: 9000,
      currency: 'UAH',
      billingDay: 5
    }
    const day = visibleFields(spec, ctx, draft).find((f) => f.name === 'billingDay')!
    expect(day.kind).toBe('day')
    expect(hintOf(day, draft)).toContain('наступному місяці')
    expect(hintOf(day, { ...draft, billingDay: 20 })).toBeUndefined()
    // A yearly one in March, on the 14th: this year's is long gone.
    const yearly = { ...draft, period: 'yearly', billingMonth: '2', billingDay: 14 }
    expect(hintOf(day, yearly)).toContain('наступного року')
    const op = phoneOpSchema.parse(buildOp(spec, ctx, draft)) as PhoneOp & { startedAt: number }
    expect(op).toMatchObject({ type: 'subscription.create', billingDay: 5, currency: 'UAH' })
    expect(op.startedAt).toBe(new Date(2026, 11, 11).getTime())
    await applied(op as Op)
    const [sub] = await s.fin.api().subscriptions()
    expect(sub).toMatchObject({ title: 'Оренда', startedAt: op.startedAt })
    // Not due — nor overdue — on 5 December: the first one is in January.
    expect(await s.fin.api().subscriptionMonth({ month: DEC })).toEqual([])
    expect(await s.fin.api().subscriptionMonth({ month: '2027-01' })).toHaveLength(1)
  })

  it('refuses a sum of 0 and fields the desktop form has not', () => {
    const base = { type: 'subscription.create', title: 'X', startedAt: s.clock.now }
    expect(phoneOpSchema.safeParse({ ...base, amount: 0 }).success).toBe(false)
    expect(phoneOpSchema.safeParse({ ...base, amount: 5, credential: 'c1' }).success).toBe(false)
    expect(phoneOpSchema.safeParse({ ...base, amount: 5 }).success).toBe(true)
  })

  it('changes with the version the phone saw; switched off and on as on the computer', async () => {
    const f = s.fin.api()
    const sub = await f.createSubscription({ title: 'Хостинг', amount: 10, startedAt: s.clock.now })
    const snapshot = await snapshotNow()
    const key = `r-${sub.id}`
    expect(recordActions('expenses', key, snapshot).map((a) => a.label)).toEqual(['Редагувати'])
    const spec = FORMS['subscription.update']
    const ctx: FormContext = { snapshot, target: sub.id, now: s.clock.now }
    expect(visibleFields(spec, ctx, spec.initial(ctx)).map((x) => x.name)).not.toContain('url')
    const op = buildOp(spec, ctx, { ...spec.initial(ctx), amount: 12, active: false })
    expect(op).toEqual({
      type: 'subscription.update',
      id: sub.id,
      baseUpdatedAt: sub.updatedAt,
      amount: 12,
      active: false
    })
    await new Promise((ok) => setTimeout(ok, 5))
    await applied(op as Op)
    expect((await f.subscriptions())[0]).toMatchObject({ amount: 12, active: false })
    expect(await run({ ...(op as Op & object), amount: 15 } as Op)).toEqual({
      state: 'rejected',
      message: EDITED_LATER
    })
  })
})

describe('a withdrawal from the phone', () => {
  it('checks the desktop dialog’s rules; one currency is rate 1', async () => {
    const op = {
      type: 'withdrawal.create',
      platformId: null,
      amount: 100,
      currency: 'USD',
      fee: 120,
      receivedCurrency: 'UAH',
      rate: 41,
      at: s.clock.now
    }
    const fee = phoneOpSchema.safeParse(op)
    expect(fee.success).toBe(false)
    expect(fee.error?.issues.map((i) => i.path[0])).toEqual(['fee'])
    expect(phoneOpSchema.safeParse({ ...op, fee: 2, rate: 0 }).success).toBe(false)
    await applied({ ...op, fee: 0, currency: 'UAH', rate: 7 } as Op)
    const [w] = await s.fin.api().withdrawals()
    expect(w).toMatchObject({ rate: 1, received: 100, platformId: null })
  })

  it('from a platform: off its balance on the phone, then in Vault’s snapshot', async () => {
    const upwork = await s.v.api.platforms.create({ name: 'Upwork', currency: 'USD' })
    const direct = await s.v.api.platforms.create({ name: 'Напряму', kind: 'direct' })
    const snapshot = await snapshotNow()
    expect(snapshot.sections.income?.platforms?.map((p) => p.name)).toEqual(['Upwork'])
    // The form: from Upwork in its currency, the rate asked between two currencies.
    const spec = FORMS['withdrawal.create']
    const ctx: FormContext = { snapshot, target: `pb-${upwork.id}`, now: s.clock.now }
    const draft = { ...spec.initial(ctx), amount: 300, fee: 5, rate: 41.5 }
    expect(draft).toMatchObject({ platformId: upwork.id, currency: 'USD', receivedCurrency: 'UAH' })
    expect(visibleFields(spec, ctx, draft).map((x) => x.name)).toContain('rate')
    expect(fieldErrors(spec, ctx, { ...draft, fee: 400 })).toHaveProperty('fee')
    const op = phoneOpSchema.parse(buildOp(spec, ctx, draft))
    // Waiting: the balance and the month's profit already have it.
    const entry = { id: 'e1', op, createdAt: s.clock.now, state: 'queued' as const, message: null }
    const shown = withPendingMoney(snapshot, { entries: [entry], recent: [] })
    expect(shown.sections.income?.platforms?.[0]).toMatchObject({ balance: -300, pending: 1 })
    const dec = shown.sections.income?.months.find((m) => m.month === DEC)
    expect(dec?.profit.USD).toBe(-5)
    await applied(op as Op)
    const after = await snapshotNow()
    expect(after.sections.income?.withdrawals?.[0]).toMatchObject({
      platformName: 'Upwork',
      received: 12_242.5
    })
    expect(after.sections.income?.platforms?.[0].balance).toBe(-300)
    // The month's view: the withdrawal, and the balance with «Виплата».
    const full = sectionView('income', after.sections)!
    const view = filterSection('income', full, after.sections, NO_FILTERS)!.view
    expect(view.groups.map((g) => g.title)).toEqual(
      expect.arrayContaining(['Виплати з платформ за грудень', 'Гроші на платформах'])
    )
    expect(view.count).toBe(1)
    expect(recordActions('income', `pb-${upwork.id}`, after).map((a) => a.label)).toEqual([
      'Виплата'
    ])
    expect(await run({ ...op, platformId: direct.id } as Op)).toEqual({
      state: 'rejected',
      message: PLATFORM_DIRECT
    })
  })
})

describe('a debt’s history on the phone', () => {
  it('shows the history and adds «Ще позичив» / «Нараховано відсотки»', async () => {
    const debts = s.fin.debts.api()
    const debt = await debts.create({
      title: 'Кредитка',
      kind: 'card',
      startBalance: 1000,
      startAt: s.clock.now - 86_400_000
    })
    await debts.addEntry({
      debtId: debt.id,
      kind: 'repay',
      at: s.clock.now - 3_600_000,
      amount: 200
    })
    const snapshot = await snapshotNow()
    const item = snapshot.sections.debts!.items[0]
    expect(item.history?.map((h) => [h.kind, h.delta, h.balanceAfter])).toEqual([
      ['repay', -200, 800]
    ])
    const section = sectionViews(snapshot).find((v) => v.id === 'debts')!
    const block = findEntry(section, debt.id)?.blocks.find((b) => b.type === 'ledger')
    expect(block?.type === 'ledger' && plain(block.rows[0].change)).toContain('−200')
    expect(recordActions('debts', debt.id, snapshot).map((a) => a.label)).toEqual([
      'Погашення',
      'Додати до боргу',
      'Редагувати'
    ])
    // Interest from the form: the balance and the month's expenses have it before Vault.
    const spec = FORMS['debt.entry']
    const ctx: FormContext = { snapshot, target: debt.id, now: s.clock.now }
    const op = phoneOpSchema.parse(
      buildOp(spec, ctx, { ...spec.initial(ctx), kind: 'interest', amount: 50 })
    )
    expect(op).toMatchObject({ type: 'debt.entry', debtId: debt.id, kind: 'interest', amount: 50 })
    const entry = { id: 'e1', op, createdAt: s.clock.now, state: 'queued' as const, message: null }
    const shown = withPendingMoney(snapshot, { entries: [entry], recent: [] })
    expect(shown.sections.debts?.items[0]).toMatchObject({ balance: 850, charged: 50 })
    expect(shown.sections.expenses?.months.find((m) => m.month === DEC)?.expenses.UAH).toBe(50)
    await applied(op as Op)
    await applied({
      type: 'debt.entry',
      debtId: debt.id,
      kind: 'borrow',
      amount: 300,
      at: s.clock.now
    })
    expect((await debts.get(debt.id))?.balance).toBe(1150)
    expect((await snapshotNow()).sections.debts?.items[0].history).toHaveLength(3)
  })
})

describe('«На життя» and the month’s lists', () => {
  it('Vault sends the limits of every month; the month’s view shows them', async () => {
    const f = s.fin.api()
    await f.createLivingLimit({ category: 'groceries', amount: 8000, currency: 'UAH' })
    await f.createExpense({
      title: 'Сільпо',
      amount: 500,
      currency: 'UAH',
      category: 'groceries',
      at: s.clock.now
    })
    const snapshot = await snapshotNow()
    const dec = snapshot.sections.expenses?.living?.find((l) => l.month === DEC)
    expect(dec?.rows[0]).toMatchObject({ category: 'groceries', limit: 8000, spent: 500 })
    const full = sectionView('expenses', snapshot.sections)!
    const view = filterSection('expenses', full, snapshot.sections, NO_FILTERS)!.view
    const living = view.groups.find((g) => g.id === 'living')
    expect(living?.title).toBe('На життя за грудень')
    expect(
      living?.entries.map((e) => [e.title, e.progress?.label && plain(e.progress.label)])
    ).toEqual([['Продукти', 'Витрачено 500,00 ₴ з 8 000,00 ₴']])
    // Not records: the count is of the one expense.
    expect(view.count).toBe(1)
  })

  it('a phone expense counts against its limit; the month shows other payments too', () => {
    const shown = withPendingMoney(SAMPLE_MORE_SNAPSHOT, {
      entries: [SAMPLE_GROCERIES, SAMPLE_WITHDRAWAL, SAMPLE_INTEREST],
      recent: []
    })
    const rows = shown.sections.expenses!.living![0].rows
    expect(rows.find((r) => r.category === 'groceries')).toMatchObject({ spent: 6020, pending: 1 })
    expect(rows.find((r) => r.category === 'transport')?.pending).toBeUndefined()
    const full = sectionView('expenses', shown.sections)!
    const view = filterSection('expenses', full, shown.sections, NO_FILTERS)!.view
    expect(view.groups.map((g) => g.id)).toEqual([
      'regular',
      'living',
      'regular-templates',
      'months'
    ])
    expect(
      view.groups.find((g) => g.id === 'regular-templates')?.entries.map((e) => e.title)
    ).toEqual(['Домен vault.dev'])
  })
})
