/**
 * Debts in the real backend: the balance comes from the history only, interest counts as an expense exactly once (and
 * nowhere else can change it), money borrowed or returned is neither income nor expense, the trash takes the history
 * along, and nothing about a debt reaches an AI provider.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { debtEntries } from '@main/db/schema'
import { RegistryRecordWriter } from '@main/services/ai/record-writer'
import { APP_SECTIONS } from '@shared/app-map'
import { registryChatBase } from '@main/services/ai/chat-base'
import { AiChatService, type AiRequester } from '@main/services/ai/chat'
import type { AiActionRunner } from '@main/services/ai/actions'
import type { DebtsApi } from '@shared/api'
import type { AiChat } from '@shared/domain/ai-chat'
import type { Debt } from '@shared/domain/debts'
import { isAiPrivate } from '@shared/entity-types'
import { AI_HIDDEN_LINK, aiSafePage, aiSafeText, wikiLink } from '@shared/wikilinks'
import { recordFromLocation } from '@/domains/ai-chat/model/context'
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

async function card(): Promise<{ api: DebtsApi; d: Debt }> {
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

  it('the trash keeps past months: its interest and repayments count until it is deleted for good', async () => {
    const { api, d } = await card()
    await api.addEntry({ debtId: d.id, kind: 'interest', at: day(3, 31), amount: 250 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 20), amount: 1000 })
    await api.remove(d.id)
    // The money was paid: a debt in the trash leaves the open list, never the past months.
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({ UAH: 250 })
    expect(fin.debts.repaidIn(day(3, 1), day(3, 31))).toEqual({ UAH: 1000 })
    expect((await api.summary()).count).toBe(0)
    v.trash.restore({ type: 'debt', id: d.id })
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({ UAH: 250 })
    await api.remove(d.id)
    v.trash.purge({ type: 'debt', id: d.id })
    expect(v.db.orm.select().from(debtEntries).all()).toEqual([])
    expect((await fin.api().month({ month: '2026-03' })).expenses).toEqual({})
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

  it('a link to a debt inside another record goes to AI without its name or id', async () => {
    const { d } = await card()
    const link = wikiLink({ type: 'debt', id: d.id }, d.title)
    const note = `Сплатити ${link} і ${wikiLink({ type: 'project', id: 'p1' }, 'Сайт')}`
    expect(aiSafeText(note)).toBe(`Сплатити ${AI_HIDDEN_LINK} і [Сайт](vault:project/p1)`)
    const client = await v.api.clients.create({ name: 'Клієнт', notes: note })
    const text = v.registry.aiText({ type: 'client', id: client.id })!
    expect(text.body).toContain(AI_HIDDEN_LINK)
    expect(text.body).not.toContain('Монобанк')
    expect(text.body).not.toContain(d.id)
    expect(text.body).toContain('Сайт')
  })

  it('the chat: no debt as context, as a found record or inside a found one; the page loses the debt id', async () => {
    const { d } = await card()
    await v.api.clients.create({
      name: 'Олена',
      notes: `Позичала через ${wikiLink({ type: 'debt', id: d.id }, d.title)}`
    })
    const request = vi.fn<AiRequester['request']>(async () => ({
      text: 'Добре.',
      model: 'stub',
      inputTokens: 1,
      outputTokens: 1
    }))
    const chats = new Map<string, AiChat>()
    const chat = new AiChatService({
      ai: { request },
      history: {
        list: () => [],
        get: (id) => chats.get(id) ?? null,
        save: (c) => void chats.set(c.id, c),
        remove: (id) => void chats.delete(id)
      },
      base: registryChatBase({ registry: v.registry, search: v.search, boards: () => [] }),
      actions: {} as AiActionRunner,
      changed: () => {}
    })
    await chat.send({
      text: 'Монобанк Олена Таємна',
      search: true,
      context: { type: 'debt', id: d.id },
      page: `/finance/debts?open=${d.id}`
    })
    const [req, opts] = request.mock.calls[0]
    const sent = JSON.stringify(req)
    expect(sent).not.toContain(d.id)
    expect(sent).not.toContain('Таємна нотатка')
    expect(sent).toContain('/finance/debts')
    // The client was found (by her name) — the debt's name in her notes is not in the prompt.
    expect(req.prompt).toContain('Олена')
    expect(req.prompt).toContain(AI_HIDDEN_LINK)
    expect(req.prompt).not.toMatch(/Монобанк, кредитка/)
    expect(opts.recordText).toBe(true)
  })

  it('a synonym from «Розумний пошук» never brings a debt: the found records pass the same filter', async () => {
    const { d } = await card()
    await v.api.clients.create({ name: 'Кредитка Приват', notes: 'Ліміт 20 000' })
    const request = vi.fn<AiRequester['request']>(async () => ({
      text: 'Добре.',
      model: 'stub',
      inputTokens: 1,
      outputTokens: 1
    }))
    const chat = new AiChatService({
      ai: { request },
      history: { list: () => [], get: () => null, save: () => {}, remove: () => {} },
      base: registryChatBase({ registry: v.registry, search: v.search, boards: () => [] }),
      actions: {} as AiActionRunner,
      // The model "knows" the debt's words: they still search only what AI may see.
      expander: { expand: async () => ['монобанк', 'кредитка', 'таємна'] },
      changed: () => {}
    })
    await chat.send({ text: 'що там з карткою', search: true })
    const sent = JSON.stringify(request.mock.calls[0][0])
    expect(sent).toContain('Кредитка Приват')
    expect(sent).not.toContain('Монобанк')
    expect(sent).not.toContain('Таємна нотатка')
    expect(sent).not.toContain(d.id)
  })

  it('the page string and the open-record chip leave debts out; the private list matches the descriptors', () => {
    expect(aiSafePage('/finance/debts?open=abc')).toBe('/finance/debts')
    expect(aiSafePage('/finance/debts?open=abc&month=2026-03')).toBe('/finance/debts?month=2026-03')
    expect(aiSafePage('/notes?open=n1')).toBe('/notes?open=n1')
    expect(recordFromLocation('/finance/debts', '?open=abc')).toBeNull()
    expect(recordFromLocation('/notes', '?open=n1')).toEqual({ type: 'note', id: 'n1' })
    for (const d of v.registry.all()) expect(isAiPrivate(d.type)).toBe(!!d.aiPrivate)
  })
})

describe('«Скасувати» of a debt edit checks the history as every write does', () => {
  const day = (m: number, d: number): number => new Date(2026, m - 1, d, 12).getTime()

  it('refuses a rollback that leaves the history before «Станом на» or overpays it, and changes nothing', async () => {
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Позика',
      kind: 'plain',
      currency: 'UAH',
      startBalance: 1000,
      startAt: day(3, 1)
    })
    const ref = { type: 'debt' as const, id: d.id }
    const snap = v.revisions.snapshot(ref)
    // While editing: an earlier start and a bigger balance, and a payment that fits only them.
    await api.update({ id: d.id, patch: { startAt: day(1, 1), startBalance: 5000 } })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(2, 1), amount: 3000 })
    expect(() => v.revisions.revert(ref, snap)).toThrow(/Станом на|раніше/)
    expect((await api.get(d.id))!).toMatchObject({ startAt: day(1, 1), startBalance: 5000 })
    // Only the start date back: the payment of February is before it.
    const snapDate = { ...snap, row: { ...snap.row, startBalance: 5000 } }
    expect(() => v.revisions.revert(ref, snapDate)).toThrow()
    // Only the balance back: the payment becomes bigger than the debt.
    const snapSum = { ...snap, row: { ...snap.row, startAt: day(1, 1) } }
    expect(() => v.revisions.revert(ref, snapSum)).toThrow(/більшим за залишок/)
    expect((await api.get(d.id))!.balance).toBe(2000)
  })
})

describe('debts: this month’s payment in the calendar and the overview', () => {
  const loan = async (startAt: number, payDay: number): Promise<{ api: DebtsApi; d: Debt }> => {
    const api = fin.debts.api()
    const d = await api.create({
      title: 'Кредит',
      kind: 'other',
      currency: 'UAH',
      startBalance: 10000,
      startAt,
      minPayment: 1000,
      payDay
    })
    return { api, d }
  }
  const payments = (from: number, to: number): { startAt: number; done: boolean }[] =>
    fin.debts
      .calendarFeed(from, to)
      .filter((i) => i.key.startsWith('debt-pay:'))
      .map((i) => ({ startAt: i.startAt, done: !!i.done }))

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(day(3, 10))
  })
  afterEach(() => vi.useRealTimers())

  it('no payment day before the debt was entered', async () => {
    await loan(day(3, 6), 5)
    expect(payments(day(3, 1), day(4, 30))).toEqual([{ startAt: day(4, 5), done: false }])
  })

  it('this month is done only once its payment is paid in full', async () => {
    const { api, d } = await loan(day(2, 1), 20)
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 8), amount: 300 })
    expect(payments(day(3, 1), day(3, 31))).toEqual([{ startAt: day(3, 20), done: false }])
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 9), amount: 700 })
    expect(payments(day(3, 1), day(3, 31))).toEqual([{ startAt: day(3, 20), done: true }])
  })

  it('the nearest payment skips a month already paid and shows what is left of a partly paid one', async () => {
    // Entered after February’s payment day: no missed month before this one.
    const { api, d } = await loan(day(2, 26), 25)
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 8), amount: 400 })
    expect((await api.summary()).next).toMatchObject({ at: day(3, 25), amount: 600 })
    await api.addEntry({ debtId: d.id, kind: 'repay', at: day(3, 9), amount: 600 })
    expect((await api.summary()).next).toMatchObject({ at: day(4, 25), amount: 1000 })
  })
})

describe('debts: a repayment is money already paid', () => {
  it('is refused when dated after today; today itself is fine', async () => {
    const { api, d } = await card()
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    await expect(
      api.addEntry({ debtId: d.id, kind: 'repay', at: tomorrow.getTime(), amount: 100 })
    ).rejects.toThrow(/не пізніше сьогодні/)
    const e = await api.addEntry({ debtId: d.id, kind: 'repay', at: Date.now(), amount: 100 })
    await expect(api.updateEntry({ id: e.id, patch: { at: tomorrow.getTime() } })).rejects.toThrow(
      /не пізніше сьогодні/
    )
  })
})
