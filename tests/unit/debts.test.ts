/**
 * Debts in the real backend: the balance comes from the history only, interest counts as an expense exactly once (and
 * nowhere else can change it), money borrowed or returned is neither income nor expense, the trash takes the history
 * along, and nothing about a debt reaches an AI provider.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/modules/finance'
import { FreelanceModule } from '@main/modules/freelance'
import { debtEntries } from '@main/db/schema'
import { RegistryRecordWriter } from '@main/services/ai/record-writer'
import { APP_SECTIONS } from '@shared/app-map'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
  v.registry.register(fin.debts.descriptor)
})
afterEach(() => v.close())

const day = (m: number, d: number): number => new Date(2026, m - 1, d, 12).getTime()

async function card() {
  const api = fin.debts.api()
  const d = await api.create({
    title: 'Монобанк, кредитка',
    kind: 'card',
    currency: 'UAH',
    startBalance: 10000,
    startAt: day(3, 1),
    rate: 3.1,
    ratePeriod: 'month',
    minPercent: 5,
    payDay: 25,
    note: 'Таємна нотатка'
  })
  return { api, d }
}

describe('debts: money rules', () => {
  it('borrowing and repaying move only the balance; interest is a month expense exactly once', async () => {
    const { api, d } = await card()
    await api.addEntry({ debtId: d.id, kind: 'borrow', at: day(3, 5), amount: 2000 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 20), amount: 3000, charge: 300 })
    await api.addEntry({ debtId: d.id, kind: 'interest', at: day(3, 31), amount: 250 })
    expect((await api.get(d.id))!.balance).toBe(9550)

    const fa = fin.api()
    const march = await fa.month({ month: '2026-03' })
    expect(march.expenses).toEqual({ UAH: 550 })
    expect(march.otherIncome).toEqual({})
    expect(march.incomeTotal).toEqual({})
    expect(march.expensesByCategory).toEqual([
      { category: 'interest', amount: 550, currency: 'UAH' }
    ])
    const year = await fa.overview({ month: '2026-03' })
    expect(year.months.find((m) => m.month === '2026-03')!.expenses).toEqual({ UAH: 550 })

    // The rows in «Витрати» are read-only: editing or deleting them there changes nothing.
    const rows = await fa.expenses({
      from: day(3, 1) - 12 * 3600_000,
      to: day(3, 31) + 12 * 3600_000
    })
    expect(rows.map((r) => r.debtId)).toEqual([d.id, d.id])
    await fa.removeExpense(rows[0].id)
    await expect(fa.updateExpense({ id: rows[0].id, patch: { amount: 1 } })).rejects.toThrow()
    expect((await fa.month({ month: '2026-03' })).expenses).toEqual({ UAH: 550 })
    expect(v.db.orm.select().from(debtEntries).all()).toHaveLength(3)

    // Editing the entry moves the expense, never doubles it.
    const [interest] = (await api.history(d.id)).filter((e) => e.kind === 'interest')
    await api.updateEntry({ id: interest.id, patch: { amount: 200, at: day(4, 1) } })
    expect((await fa.month({ month: '2026-03' })).expenses).toEqual({ UAH: 300 })
    expect((await fa.month({ month: '2026-04' })).expenses).toEqual({ UAH: 200 })
  })

  it('«Мені винні»: money returned is no income and their interest no expense; living limits never see interest', async () => {
    const api = fin.debts.api()
    const owed = await api.create({
      title: 'Олег',
      direction: 'owed',
      startBalance: 500,
      startAt: day(3, 1)
    })
    await api.addEntry({ debtId: owed.id, kind: 'repay', at: day(3, 10), amount: 500 })
    await api.addEntry({ debtId: owed.id, kind: 'interest', at: day(3, 11), amount: 50 })
    const march = await fin.api().month({ month: '2026-03' })
    expect(march.otherIncome).toEqual({})
    expect(march.expenses).toEqual({})
    await expect(
      api.create({ title: 'X', direction: 'owed', kind: 'card', startBalance: 1, startAt: 1 })
    ).rejects.toThrow(/Мені винні/)

    const { d } = await card()
    await api.addEntry({ debtId: d.id, kind: 'fee', at: day(3, 12), amount: 99 })
    await fin.api().createLivingLimit({ category: 'bank', amount: 100, currency: 'UAH' })
    const living = await fin.api().living({ month: '2026-03' })
    expect(living.rows[0]).toMatchObject({ category: 'bank', spent: 0, otherCurrencies: {} })
  })

  it('a reconcile records the difference to the bank; a decrease is a correction, not income', async () => {
    const { api, d } = await card()
    // A rise must say how much of it is interest (0 is an answer): the rest is plain growth (unlisted purchases).
    await expect(
      api.addEntry({ debtId: d.id, kind: 'reconcile', at: day(3, 31), amount: 10500 })
    ).rejects.toThrow(/яка частина різниці/)
    await api.addEntry({
      debtId: d.id,
      kind: 'reconcile',
      at: day(3, 31),
      amount: 10500,
      charge: 310
    })
    await api.addEntry({ debtId: d.id, kind: 'reconcile', at: day(4, 30), amount: 10000 })
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({ UAH: 310 })
    expect((await fin.api().month({ month: '2026-04' })).expenses).toEqual({})
    expect((await api.get(d.id))!.balance).toBe(10000)
  })

  it('a repayment over the balance needs an explicit choice; a repaid debt is closed and reopens with a new entry', async () => {
    const api = fin.debts.api()
    const d = await api.create({ title: 'Друг', startBalance: 1000, startAt: day(3, 1) })
    await expect(
      api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 2), amount: 1200 })
    ).rejects.toThrow(/більший за залишок/)
    expect(v.db.orm.select().from(debtEntries).all()).toHaveLength(0)
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 2), amount: 1000 })
    expect(await api.get(d.id)).toMatchObject({ status: 'closed', closedAt: day(3, 2) })
    expect(await api.list({})).toEqual([])
    expect((await api.list({ status: 'closed' })).map((x) => x.id)).toEqual([d.id])
    await api.addEntry({ debtId: d.id, kind: 'borrow', at: day(3, 9), amount: 100 })
    expect(await api.get(d.id)).toMatchObject({ status: 'open', balance: 100 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 10), amount: 150, overpay: true })
    expect(await api.get(d.id)).toMatchObject({ status: 'overpaid', balance: -50 })
  })

  it('the trash takes the history along: its interest leaves the totals, a restore brings it back', async () => {
    const { api, d } = await card()
    await api.addEntry({ debtId: d.id, kind: 'interest', at: day(3, 31), amount: 250 })
    await api.remove(d.id)
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({})
    expect((await api.summary()).count).toBe(0)
    v.trash.restore({ type: 'debt', id: d.id })
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({ UAH: 250 })
    await api.remove(d.id)
    v.trash.purge({ type: 'debt', id: d.id })
    expect(v.db.orm.select().from(debtEntries).all()).toEqual([])
  })

  it('summary: per currency, what is left this month, the nearest payment', async () => {
    const api = fin.debts.api()
    await card()
    await api.create({
      title: 'Кредит',
      kind: 'other',
      currency: 'USD',
      startBalance: 900,
      startAt: day(3, 1),
      minPayment: 100,
      payDay: 1
    })
    await api.create({ title: 'Олег', direction: 'owed', startBalance: 300, startAt: day(3, 1) })
    const s = await api.summary()
    expect(s.owe).toEqual({ UAH: 10000, USD: 900 })
    expect(s.owed).toEqual({ UAH: 300 })
    expect(s.dueThisMonth).toEqual({ UAH: 500, USD: 100 })
    expect(s.next).not.toBeNull()
  })
})

describe('debts: history stays consistent', () => {
  it('a change that makes any repayment bigger than the balance needs the explicit choice', async () => {
    const api = fin.debts.api()
    const d = await api.create({ title: 'Друг', startBalance: 1000, startAt: day(3, 1) })
    const borrow = await api.addEntry({ debtId: d.id, kind: 'borrow', at: day(3, 5), amount: 500 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 20), amount: 1500 })
    // A backdated repayment pushes the later one over the balance.
    await expect(
      api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 10), amount: 200 })
    ).rejects.toThrow(/пізніший платіж/)
    // Deleting or shrinking the borrowing, lowering the start balance — same.
    await expect(api.removeEntry(borrow.id)).rejects.toThrow(/більшим за залишок/)
    await expect(api.updateEntry({ id: borrow.id, patch: { amount: 100 } })).rejects.toThrow(
      /більшим за залишок/
    )
    await expect(api.update({ id: d.id, patch: { startBalance: 900 } })).rejects.toThrow(
      /більшим за залишок/
    )
    expect((await api.get(d.id))!.balance).toBe(0)
    // Chosen explicitly: kept as an overpayment.
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 10), amount: 200, overpay: true })
    expect(await api.get(d.id)).toMatchObject({ status: 'overpaid', balance: -200 })
    // An overpayment that is only kept (a note edited) asks nothing again.
    await api.update({ id: d.id, patch: { note: 'ok' } })
  })

  it('currency and direction stay once there is history', async () => {
    const api = fin.debts.api()
    const d = await api.create({ title: 'Друг', startBalance: 1000, startAt: day(3, 1) })
    await api.update({ id: d.id, patch: { currency: 'USD' } })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 2), amount: 10 })
    await expect(api.update({ id: d.id, patch: { currency: 'UAH' } })).rejects.toThrow(
      /Валюту й напрям/
    )
    await expect(api.update({ id: d.id, patch: { direction: 'owed' } })).rejects.toThrow(
      /Валюту й напрям/
    )
    expect((await api.get(d.id))!.currency).toBe('USD')
  })

  it('no entry before «Станом на», and the start can not move past the entries', async () => {
    const api = fin.debts.api()
    const d = await api.create({ title: 'Друг', startBalance: 1000, startAt: day(3, 10) })
    await expect(
      api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 9), amount: 10 })
    ).rejects.toThrow(/Станом на/)
    // The same day is fine.
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 10) + 3600_000, amount: 10 })
    await expect(api.update({ id: d.id, patch: { startAt: day(3, 11) } })).rejects.toThrow(
      /Станом на/
    )
  })

  it('the month payment comes from the balance before this month’s repayments; hidden fields are ignored', async () => {
    const api = fin.debts.api()
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0).getTime()
    const d = await api.create({
      title: 'Кредитка',
      kind: 'card',
      startBalance: 10000,
      startAt: start,
      minPercent: 5,
      payDay: 28,
      // Kept from another kind: a card has no due date.
      dueAt: start + 2 * 86_400_000
    })
    expect((await api.get(d.id))!.required).toBe(500)
    await api.addEntry({
      debtId: d.id,
      kind: 'repay',
      at: Math.max(start, Date.now() - 1000),
      amount: 300
    })
    const after = (await api.get(d.id))!
    expect(after).toMatchObject({ required: 500, paidThisMonth: 300, balance: 9700 })
    expect(new Date(after.nextDueAt!).getDate()).not.toBe(
      new Date(start + 2 * 86_400_000).getDate()
    )
  })
})

describe('debts: privacy', () => {
  it('no AI path reads, finds or edits a debt; Ctrl+K still finds it', async () => {
    const { d } = await card()
    const ref = { type: 'debt' as const, id: d.id }
    expect(v.registry.aiVisible('debt')).toBe(false)
    expect(v.registry.aiText(ref)).toBeNull()
    // Other records still go (the check is per type).
    expect(v.registry.aiVisible('project')).toBe(true)
    const writer = new RegistryRecordWriter({
      ctx: v.db,
      registry: v.registry,
      tags: v.tags,
      search: v.search,
      revisions: v.revisions,
      trash: v.trash
    })
    expect(writer.canAppend(ref)).toBe(false)
    expect(() => writer.appendText(ref, 'x')).toThrow()
    expect(() => writer.addTags(ref, ['борги'])).toThrow()
    expect(v.search.query({ text: 'Таємна' }).map((h) => h.type)).toEqual(['debt'])
    // The chat's map of sections names the page but no record type, so the chat never creates or finds debts.
    expect(APP_SECTIONS.find((s) => s.path === '/finance/debts')).toMatchObject({
      types: [],
      action: null
    })
  })
})
