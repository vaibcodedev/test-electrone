/**
 * Regular incomes and payments on the phone, end to end on a real database: a regular income added and changed from
 * the phone (monthly, weekly every N weeks, daily on weekdays), Vault's snapshot of the month's occurrences, the
 * phone's month list and record, and «Отримано» / «Оплачено» — idempotent, never over a mark made on the computer.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import {
  CURRENCY_CHANGED,
  MARKED_THERE,
  NOT_DUE,
  NOT_EXPECTED,
  REGULAR_GONE
} from '@main/services/phone/inbox/apply-regular'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
import { buildOp, FORMS, visibleFields, type FormContext } from '../../src/mobile/model/forms'
import { recordActions } from '../../src/mobile/model/record-actions'
import { withPhoneMarks } from '../../src/mobile/model/regular-marks'
import { findEntry, searchRows, sectionView, sectionViews } from '../../src/mobile/model/sections'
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

async function applied(op: Op): Promise<string | null | undefined> {
  const r = await run(op)
  expect(r.state, `${op.type}: ${r.message}`).toBe('applied')
  return r.message
}

const snapshotNow = (): Promise<PhoneSnapshot> =>
  buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms: [], edits: true }
  )

/** The clock is 11 December 2026 (a Friday). */
const DEC = '2026-12'

describe('regular income from the phone', () => {
  it('adds weekly, daily and monthly ones with their schedule', async () => {
    const f = s.fin.api()
    await applied({
      type: 'regular-income.create',
      title: 'Фриланс',
      amount: 200,
      currency: 'USD',
      period: 'week',
      weekday: 5,
      everyWeeks: 2,
      startedAt: new Date(2026, 11, 1).getTime()
    })
    await applied({
      type: 'regular-income.create',
      title: 'Чайові',
      amount: 50,
      period: 'day',
      weekdaysOnly: true
    })
    await applied({ type: 'regular-income.create', title: 'Зарплата', amount: 30_000, day: 5 })
    const all = await f.regularIncomes()
    expect(all.find((r) => r.title === 'Фриланс')).toMatchObject({
      period: 'week',
      weekday: 5,
      everyWeeks: 2,
      currency: 'USD',
      kind: 'salary'
    })
    expect(all.find((r) => r.title === 'Чайові')).toMatchObject({
      period: 'day',
      weekdaysOnly: true
    })
    // Every second Friday from 1 December: the 4th and the 18th.
    const rows = await f.regularIncomeMonth({ month: DEC })
    expect(rows.filter((r) => r.title === 'Фриланс').map((r) => r.key)).toEqual([
      '2026-12-04',
      '2026-12-18'
    ])
    // Weekdays of December: 23.
    expect(rows.filter((r) => r.title === 'Чайові')).toHaveLength(23)
  })

  it('a change of one the computer changed since is refused', async () => {
    const f = s.fin.api()
    const r = await f.createRegularIncome({ title: 'Зарплата', amount: 1000 })
    await new Promise((ok) => setTimeout(ok, 5))
    await applied({
      type: 'regular-income.update',
      id: r.id,
      baseUpdatedAt: r.updatedAt,
      period: 'week',
      weekday: 1
    })
    expect((await f.regularIncomes())[0]).toMatchObject({
      period: 'week',
      weekday: 1,
      amount: 1000
    })
    expect(
      await run({ type: 'regular-income.update', id: r.id, baseUpdatedAt: r.updatedAt, amount: 5 })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
  })
})

describe('«Отримано» and «Оплачено»', () => {
  it('marks an occurrence once; a mark made on the computer stays as it is', async () => {
    const f = s.fin.api()
    const r = await f.createRegularIncome({ title: 'Зарплата', amount: 1000, day: 5 })
    const mark = {
      type: 'regular-income.receive' as const,
      id: r.id,
      key: DEC,
      currency: 'UAH' as const
    }
    expect(await applied({ ...mark, amount: 950 })).toBeNull()
    // The same mark again (another entry): nothing new, the amount as it is.
    expect(await applied({ ...mark, amount: 950 })).toBeNull()
    const range = { from: new Date(2026, 11, 1).getTime(), to: new Date(2026, 11, 31).getTime() }
    expect(await f.incomes(range)).toMatchObject([{ amount: 950, regularKey: DEC }])
    // Marked on the computer with another sum: the computer's stays.
    await f.setRegularIncomeReceived({ id: r.id, key: '2026-11', received: true, amount: 700 })
    expect(await applied({ ...mark, key: '2026-11', amount: 1000 })).toBe(MARKED_THERE)
    const nov = await f.regularIncomeMonth({ month: '2026-11' })
    expect(nov[0].receivedAmount).toBe(700)
  })

  it('refuses a day the schedule has not, a changed currency and a deleted income', async () => {
    const f = s.fin.api()
    const r = await f.createRegularIncome({
      title: 'Тижнева',
      amount: 100,
      period: 'week',
      weekday: 1
    })
    const mark = {
      type: 'regular-income.receive' as const,
      id: r.id,
      currency: 'UAH' as const,
      amount: 100
    }
    expect(await run({ ...mark, key: '2026-12-08' })).toEqual({
      state: 'rejected',
      message: NOT_EXPECTED
    })
    await f.updateRegularIncome({ id: r.id, patch: { currency: 'USD' } })
    expect(await run({ ...mark, key: '2026-12-07' })).toEqual({
      state: 'rejected',
      message: CURRENCY_CHANGED
    })
    await f.removeRegularIncome(r.id)
    expect(await run({ ...mark, key: '2026-12-07' })).toEqual({
      state: 'rejected',
      message: REGULAR_GONE
    })
    expect(await f.incomes({ from: 0, to: Date.now() * 2 })).toEqual([])
  })

  it('a regular payment paid once for its month; never in a month it is not due', async () => {
    const f = s.fin.api()
    const sub = await f.createSubscription({ title: 'Хостинг', amount: 10, billingDay: 5 })
    const pay = {
      type: 'subscription.pay' as const,
      id: sub.id,
      currency: 'USD' as const,
      amount: 12
    }
    expect(await applied({ ...pay, month: DEC })).toBeNull()
    await applied({ ...pay, month: DEC })
    const rows = await f.subscriptionMonth({ month: DEC })
    expect(rows[0]).toMatchObject({ paidAmount: 12 })
    expect(await f.expenses({ from: 0, to: Date.now() * 2 })).toHaveLength(1)
    const yearly = await f.createSubscription({
      title: 'Домен',
      amount: 15,
      period: 'yearly',
      billingMonth: 2
    })
    expect(await run({ ...pay, id: yearly.id, month: DEC })).toEqual({
      state: 'rejected',
      message: NOT_DUE
    })
  })
})

describe('the phone’s month', () => {
  it('lists the month’s occurrences, offers «Отримано» and makes the mark from the form', async () => {
    const f = s.fin.api()
    const r = await f.createRegularIncome({
      title: 'Тижнева',
      amount: 100,
      period: 'week',
      weekday: 1
    })
    await f.setRegularIncomeReceived({ id: r.id, key: '2026-12-07', received: true })
    const sub = await f.createSubscription({ title: 'Хостинг', amount: 10, billingDay: 5 })
    const snapshot = await snapshotNow()
    const income = snapshot.sections.income!
    expect(income.regular?.[0]).toMatchObject({ id: r.id, period: 'week', weekday: 1 })
    const dec = income.regularMonths?.find((m) => m.month === DEC)
    expect(dec?.rows.map((o) => [o.key, o.received])).toEqual([
      ['2026-12-07', true],
      ['2026-12-14', false],
      ['2026-12-21', false],
      ['2026-12-28', false]
    ])

    // The month on the phone: one card for the income, «отримано 1 з 4».
    const full = sectionView('income', snapshot.sections)!
    const view = filterSection('income', full, snapshot.sections, NO_FILTERS)!.view
    const group = view.groups.find((g) => g.id === 'regular')!
    expect(group.title).toBe('Регулярні доходи на грудень')
    const key = `ri-${r.id}@${DEC}`
    expect(group.entries.map((e) => [e.key, e.progress?.label])).toEqual([[key, 'Отримано 1 з 4']])
    // The record opens from the whole copy too; the month records are never searched (the template is).
    const sections = sectionViews(snapshot)
    const section = sections.find((x) => x.id === 'income')!
    expect(findEntry(section, key)?.title).toBe('Тижнева')
    const found = searchRows(sections, 'Тижнева').flatMap((row) =>
      row.type === 'entry' ? [row.entry.key] : []
    )
    expect(found).toContain(`ri-${r.id}`)
    expect(found.filter((k) => k.includes('@'))).toEqual([])
    expect(recordActions('income', key, snapshot).map((a) => a.label)).toEqual([
      'Отримано',
      'Редагувати'
    ])

    // «Отримано» from the record: the next payday not received, the income's sum.
    const ctx: FormContext = { snapshot, target: key, now: s.clock.now }
    const spec = FORMS['regular-income.receive']
    expect(spec.unavailable?.(ctx) ?? null).toBeNull()
    const draft = spec.initial(ctx)
    expect(draft).toMatchObject({ key: '2026-12-14', amount: 100 })
    const choices = visibleFields(spec, ctx, draft).find((x) => x.name === 'key')
    expect(choices?.kind).toBe('choice')
    const op = buildOp(spec, ctx, { ...draft, amount: 120 })
    expect(phoneOpSchema.parse(op)).toEqual({
      type: 'regular-income.receive',
      id: r.id,
      key: '2026-12-14',
      amount: 120,
      currency: 'UAH'
    })

    // Waiting for Vault, the occurrence shows received and is no longer offered.
    const entry = {
      id: 'e1',
      op: phoneOpSchema.parse(op),
      createdAt: 0,
      state: 'queued' as const,
      message: null
    }
    const marked = withPhoneMarks(snapshot, { entries: [entry], recent: [] })
    const later = marked.sections.income!.regularMonths!.find((m) => m.month === DEC)!
    expect(later.rows.find((o) => o.key === '2026-12-14')).toMatchObject({
      received: true,
      amount: 120
    })
    expect(spec.initial({ ...ctx, snapshot: marked })).toMatchObject({ key: '2026-12-21' })

    await applied(op as Op)
    const rows = await f.regularIncomeMonth({ month: DEC })
    expect(rows.find((o) => o.key === '2026-12-14')).toMatchObject({ receivedAmount: 120 })

    // «Оплачено» for the payment of the month.
    const payKey = `r-${sub.id}@${DEC}`
    expect(recordActions('expenses', payKey, snapshot).map((a) => a.label)).toEqual([
      'Оплачено',
      'Редагувати'
    ])
    const payCtx: FormContext = { snapshot, target: payKey, now: s.clock.now }
    const pay = buildOp(
      FORMS['subscription.pay'],
      payCtx,
      FORMS['subscription.pay'].initial(payCtx)
    )
    expect(phoneOpSchema.parse(pay)).toEqual({
      type: 'subscription.pay',
      id: sub.id,
      month: DEC,
      amount: 10,
      currency: 'USD'
    })
  })

  it('the form shows the fields of the chosen period only', () => {
    const spec = FORMS['regular-income.create']
    const ctx = { snapshot: { sections: {} } as PhoneSnapshot, now: s.clock.now }
    const names = (period: string): string[] =>
      visibleFields(spec, ctx, { ...spec.initial(ctx), period }).map((f) => f.name)
    expect(names('month')).toContain('day')
    expect(names('month')).not.toContain('weekday')
    expect(names('week')).toEqual(expect.arrayContaining(['weekday', 'everyWeeks']))
    expect(names('week')).not.toContain('day')
    expect(names('day')).toContain('weekdaysOnly')
    const op = buildOp(spec, ctx, {
      ...spec.initial(ctx),
      period: 'week',
      title: 'Аванс',
      amount: 500,
      weekday: '3',
      everyWeeks: '2'
    }) as Record<string, unknown>
    expect(op).toMatchObject({ period: 'week', weekday: 3, everyWeeks: 2 })
    expect(op.day).toBeUndefined()
    expect(phoneOpSchema.safeParse(op).success).toBe(true)
  })
})
