/**
 * Every operation the phone may send, applied on a real database through the modules' own create paths: what is made,
 * the desktop's defaults (client terms of a project, a repayment's month and commission), checklist runs with ticks
 * made before Vault saw them, and the later change winning a tick.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TICKS_LOST } from '@main/services/phone/inbox/apply-checklists'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

/** Sends, takes and returns the ledger row (what was made). */
async function apply(op: Parameters<InboxSetup['send']>[0]): Promise<{ id: string; ref: string }> {
  const id = await s.send(op)
  await s.take()
  const row = s.ledger.get(id)
  expect(row?.state, `${op.type}: ${row?.message}`).toBe('applied')
  return { id, ref: row?.ref?.id ?? '' }
}

describe('records', () => {
  it('idea, note, ШІ-база, library, word, question, template', async () => {
    const idea = await apply({ type: 'idea.create', title: 'Ідея з телефона', body: 'текст' })
    expect(await s.ideas.api().get(idea.ref)).toMatchObject({
      title: 'Ідея з телефона',
      status: 'inbox'
    })
    const note = await apply({ type: 'note.create', title: 'Нотатка', folder: 'Дорога' })
    expect(await s.knowledge.notesApi().get(note.ref)).toMatchObject({ folder: 'Дорога', body: '' })
    const ai = await apply({
      type: 'claude.create',
      kind: 'prompt',
      title: 'Промт',
      url: 'https://example.com/p',
      works: true
    })
    expect(await s.knowledge.claudeApi().get(ai.ref)).toMatchObject({ kind: 'prompt', works: true })
    const lib = await apply({
      type: 'library.create',
      name: 'zod',
      npmUrl: 'https://npmjs.com/zod'
    })
    expect(await s.knowledge.librariesApi().get(lib.ref)).toMatchObject({
      name: 'zod',
      status: 'want'
    })
    const word = await apply({ type: 'word.create', term: 'rollout', translation: 'викатка' })
    expect(await s.v.api.english.get(word.ref)).toMatchObject({ term: 'rollout', kind: 'word' })
    const q = await apply({ type: 'question.create', question: 'Що таке замикання?', topic: 'JS' })
    expect(await s.v.api.jobs.question(q.ref)).toMatchObject({
      category: 'technical',
      difficulty: 2
    })
    const t = await apply({ type: 'template.create', title: 'Привітання', body: 'Привіт, {name}' })
    expect((await s.v.api.templates.get(t.ref))?.purpose).toBeTruthy()
  })

  it('a bookmark: as from the extension — the same page twice is one bookmark', async () => {
    const a = await apply({ type: 'bookmark.create', url: 'https://example.com/a', notes: 'n' })
    expect(await s.knowledge.bookmarksApi().get(a.ref)).toMatchObject({
      url: 'https://example.com/a',
      title: 'example.com',
      notes: 'n'
    })
    const again = await s.send({ type: 'bookmark.create', url: 'http://www.example.com/a/' })
    await s.take()
    expect(s.ledger.get(again)).toMatchObject({
      state: 'applied',
      message: 'Уже є в Закладках — другу не створено'
    })
    expect(s.ledger.get(again)?.ref?.id).toBe(a.ref)
  })

  it('a client and a project with the client’s usual terms; explicit terms win', async () => {
    const platform = await s.v.api.platforms.create({ name: 'Upwork' })
    const client = await apply({
      type: 'client.create',
      name: 'ACME',
      website: 'https://acme.test',
      platformId: platform.id
    })
    await s.v.api.clients.update({
      id: client.ref,
      patch: { defaultBilling: 'hourly', defaultRate: 40, currency: 'EUR' }
    })
    const p = await apply({ type: 'project.create', title: 'Сайт', clientId: client.ref })
    expect(await s.v.api.projects.get(p.ref)).toMatchObject({
      billing: 'hourly',
      rate: 40,
      currency: 'EUR',
      platformId: platform.id
    })
    const own = await apply({
      type: 'project.create',
      title: 'Фікс',
      clientId: client.ref,
      billing: 'fixed',
      amount: 300,
      currency: 'USD',
      platformId: null
    })
    expect(await s.v.api.projects.get(own.ref)).toMatchObject({
      billing: 'fixed',
      fixedPrice: 300,
      rate: 0,
      currency: 'USD',
      platformId: null
    })
    const bare = await apply({ type: 'project.create', title: 'Без клієнта' })
    expect(await s.v.api.projects.get(bare.ref)).toMatchObject({
      billing: 'fixed',
      currency: 'USD'
    })
  })
})

describe('Фінанси', () => {
  it('income and an expense', async () => {
    const at = s.clock.now
    await apply({ type: 'income.create', title: 'Продаж', amount: 500, at })
    await apply({
      type: 'expense.create',
      title: 'Кава',
      amount: 3,
      currency: 'EUR',
      category: 'fun',
      at
    })
    const range = { from: at - 1, to: at + 1 }
    expect(await s.fin.api().incomes(range)).toMatchObject([
      { title: 'Продаж', currency: 'UAH', kind: 'other' }
    ])
    expect(await s.fin.api().expenses(range)).toMatchObject([{ title: 'Кава', category: 'fun' }])
  })

  it('a debt and a repayment with the desktop form’s month and installment commission', async () => {
    const debt = await apply({
      type: 'debt.create',
      title: 'Розстрочка',
      kind: 'installment',
      startBalance: 1200,
      startAt: s.clock.now - 86_400_000,
      minPayment: 100,
      monthlyFee: 15,
      paymentsLeft: 12
    })
    await apply({ type: 'debt.repay', debtId: debt.ref, amount: 115, at: s.clock.now })
    await apply({ type: 'debt.repay', debtId: debt.ref, amount: 50, at: s.clock.now })
    const history = await s.fin.debts.api().history(debt.ref)
    const repays = history
      .filter((h) => h.kind === 'repay')
      .sort((a, b) => a.createdAt - b.createdAt)
    expect(repays.map((r) => [r.charge, r.forMonth])).toEqual([
      [15, '2026-12'],
      [null, '2026-12']
    ])
  })

  it('the commission is decided by the repayment’s own month, not the day Vault takes it', async () => {
    const debt = await apply({
      type: 'debt.create',
      title: 'Розстрочка',
      kind: 'installment',
      startBalance: 1200,
      startAt: new Date(2026, 9, 1, 12).getTime(),
      minPayment: 100,
      monthlyFee: 15,
      paymentsLeft: 12
    })
    const nov = new Date(2026, 10, 20, 12).getTime()
    // December's commission is already taken; a November payment queued on the phone still owes November's.
    await apply({ type: 'debt.repay', debtId: debt.ref, amount: 115, at: s.clock.now })
    await apply({ type: 'debt.repay', debtId: debt.ref, amount: 116, at: nov })
    // November is paid now: a later November payment and one marked for November owe none.
    await apply({ type: 'debt.repay', debtId: debt.ref, amount: 50, at: nov + 1000 })
    await apply({
      type: 'debt.repay',
      debtId: debt.ref,
      amount: 51,
      at: s.clock.now,
      forMonth: '2026-11'
    })
    // An explicit January payment entered in December owes January's.
    await apply({
      type: 'debt.repay',
      debtId: debt.ref,
      amount: 100,
      at: s.clock.now,
      forMonth: '2027-01'
    })
    const repays = (await s.fin.debts.api().history(debt.ref))
      .filter((h) => h.kind === 'repay')
      .sort((a, b) => a.amount - b.amount)
    expect(repays.map((r) => [r.amount, r.charge, r.forMonth])).toEqual([
      [50, null, '2026-11'],
      [51, null, '2026-11'],
      [100, 15, '2027-01'],
      [115, 15, '2026-12'],
      [116, 15, '2026-11']
    ])
  })

  it('a repayment over the balance is refused unless overpay', async () => {
    const debt = await apply({
      type: 'debt.create',
      title: 'Друг',
      startBalance: 100,
      startAt: s.clock.now - 1000
    })
    const over = await s.send({
      type: 'debt.repay',
      debtId: debt.ref,
      amount: 150,
      at: s.clock.now
    })
    await s.take()
    expect(s.ledger.get(over)?.state).toBe('rejected')
    await apply({
      type: 'debt.repay',
      debtId: debt.ref,
      amount: 150,
      at: s.clock.now,
      overpay: true
    })
    expect((await s.fin.debts.api().get(debt.ref))?.balance).toBe(-50)
  })

  it('a plan and money put aside for it', async () => {
    const plan = await apply({
      type: 'plan.create',
      title: 'Ноутбук',
      amount: 40000,
      startMonth: '2026-12',
      deadline: '2027-06'
    })
    await apply({ type: 'plan.contribute', planId: plan.ref, amount: 2000, at: s.clock.now })
    const rows = s.v.db.sqlite
      .prepare('SELECT amount FROM plan_contributions WHERE plan_id = ?')
      .all(plan.ref)
    expect(rows).toEqual([{ amount: 2000 }])
  })
})

describe('checklists', () => {
  async function template(): Promise<{ id: string; items: string[] }> {
    const t = await s.v.api.checklists.importTemplate({
      title: 'Реліз',
      sections: [{ title: 'Перед', items: ['Тести', 'Збірка', 'Нотатки'] }]
    })
    const d = await s.v.api.checklists.get(t.id)
    return { id: t.id, items: d?.items.map((i) => i.id) ?? [] }
  }

  it('a new checklist template from lines; without items it is refused', async () => {
    const ok = await s.send({
      type: 'checklist.create',
      title: 'Деплой',
      items: 'Тести\n\n  Збірка  \nРеліз'
    })
    const bad = await s.send({ type: 'checklist.create', title: 'Порожній', items: ' \n ' })
    await s.take()
    expect(s.ledger.get(bad)?.state).toBe('rejected')
    const t = await s.v.api.checklists.get(s.ledger.get(ok)?.ref?.id ?? '')
    expect(t).toMatchObject({ kind: 'template', title: 'Деплой' })
    expect(t?.items.map((i) => i.text)).toEqual(['Тести', 'Збірка', 'Реліз'])
  })

  it('a run started on the phone with the ticks made before Vault saw it; ticks by its item id', async () => {
    const tpl = await template()
    const start = await s.send({
      type: 'checklist.start',
      templateId: tpl.id,
      title: 'Реліз 1.2',
      ticks: [
        { item: tpl.items[0], done: true, at: 1 },
        { item: tpl.items[1], done: true, at: 2 },
        { item: tpl.items[1], done: false, at: 3 }
      ]
    })
    const later = await s.send({
      type: 'checklist.tick',
      startOp: start,
      item: tpl.items[2],
      done: true,
      at: s.clock.now
    })
    await s.take()
    expect(s.ledger.get(later)?.state).toBe('applied')
    const run = await s.v.api.checklists.get(s.ledger.get(start)?.ref?.id ?? '')
    expect(run).toMatchObject({ kind: 'run', title: 'Реліз 1.2', templateId: tpl.id })
    expect(run?.items.map((i) => i.done)).toEqual([true, false, true])
    // The template itself is untouched.
    expect((await s.v.api.checklists.get(tpl.id))?.items.every((i) => !i.done)).toBe(true)
  })

  it('a tick in a known run; a later tick on the computer wins over an older untick', async () => {
    const tpl = await template()
    const run = await s.v.api.checklists.instantiate({ templateId: tpl.id, title: 'Run' })
    const items = (await s.v.api.checklists.get(run.id))?.items ?? []
    await apply({
      type: 'checklist.tick',
      run: run.id,
      item: items[0].id,
      done: true,
      at: s.clock.now
    })
    // Ticked on the computer now; the phone's untick was made an hour before.
    await s.v.api.checklists.updateItem({ id: items[1].id, patch: { done: true } })
    const old = await s.send({
      type: 'checklist.tick',
      run: run.id,
      item: items[1].id,
      done: false,
      at: Date.now() - 3_600_000
    })
    await s.take()
    expect(s.ledger.get(old)?.message).toMatch(/пізніше/)
    expect((await s.v.api.checklists.get(run.id))?.items.map((i) => i.done)).toEqual([
      true,
      true,
      false
    ])
  })

  it('an untick on the computer wins over an older tick from the phone, not over a newer one', async () => {
    const tpl = await template()
    const run = await s.v.api.checklists.instantiate({ templateId: tpl.id, title: 'Run' })
    const items = (await s.v.api.checklists.get(run.id))?.items ?? []
    for (const item of items.slice(0, 2)) {
      await s.v.api.checklists.updateItem({ id: item.id, patch: { done: true } })
      await s.v.api.checklists.updateItem({ id: item.id, patch: { done: false } })
    }
    // Ticked on the phone an hour before the untick: the untick stays.
    const old = await s.send({
      type: 'checklist.tick',
      run: run.id,
      item: items[0].id,
      done: true,
      at: Date.now() - 3_600_000
    })
    // Ticked on the phone after it: the tick is the later change.
    const fresh = await s.send({
      type: 'checklist.tick',
      run: run.id,
      item: items[1].id,
      done: true,
      at: Date.now() + 1000
    })
    s.clock.now = Date.now() + 60_000
    await s.take()
    expect(s.ledger.get(old)?.message).toMatch(/пізніше/)
    expect(s.ledger.get(fresh)?.message).toBeNull()
    expect((await s.v.api.checklists.get(run.id))?.items.map((i) => i.done)).toEqual([
      false,
      true,
      false
    ])
  })

  it('a run made but its ticks failing is reported applied (no second run invited)', async () => {
    const tpl = await template()
    s.api.checklists = {
      ...s.api.checklists,
      updateItem: async () => {
        throw new Error('disk full')
      }
    }
    const start = await s.send({
      type: 'checklist.start',
      templateId: tpl.id,
      title: 'Run',
      ticks: [{ item: tpl.items[0], done: true, at: 1 }]
    })
    await s.take()
    expect(s.ledger.get(start)).toMatchObject({ state: 'applied', message: TICKS_LOST })
    expect(await s.v.api.checklists.get(s.ledger.get(start)?.ref?.id ?? '')).toMatchObject({
      kind: 'run'
    })
  })

  it('a phone clock running ahead does not beat a later tick on the computer', async () => {
    const tpl = await template()
    const run = await s.v.api.checklists.instantiate({ templateId: tpl.id, title: 'Run' })
    const items = (await s.v.api.checklists.get(run.id))?.items ?? []
    await s.v.api.checklists.updateItem({ id: items[0].id, patch: { done: true } })
    await s.send({
      type: 'checklist.tick',
      run: run.id,
      item: items[0].id,
      done: false,
      at: Date.now() + 86_400_000
    })
    s.clock.now = Date.now() - 60_000
    await s.take()
    expect((await s.v.api.checklists.get(run.id))?.items[0].done).toBe(true)
  })

  it('a tick for a run whose start was refused, a template that is gone, a run that is gone', async () => {
    const start = await s.send({ type: 'checklist.start', templateId: 'missing', title: 'X' })
    const tick = await s.send({
      type: 'checklist.tick',
      startOp: start,
      item: 'i',
      done: true,
      at: 1
    })
    const gone = await s.send({
      type: 'checklist.tick',
      run: 'missing',
      item: 'i',
      done: true,
      at: 1
    })
    await s.take()
    expect(s.ledger.get(start)).toMatchObject({
      state: 'rejected',
      message: expect.stringMatching(/Шаблон/)
    })
    expect(s.ledger.get(tick)).toMatchObject({
      state: 'rejected',
      message: expect.stringMatching(/не запустився/)
    })
    expect(s.ledger.get(gone)).toMatchObject({
      state: 'rejected',
      message: expect.stringMatching(/не знайдено/)
    })
  })
})
