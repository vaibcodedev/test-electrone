/**
 * Changes from the phone, applied on a real database through the modules' own updates: only the fields sent change;
 * a record changed on the computer since the phone's copy (or gone) refuses the edit; links the phone's copy hid come
 * back; income and expenses are checked by the fields the phone saw.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EDITED_LATER,
  HIDDEN_LINKS,
  HIDDEN_LINKS_SHOWN,
  RECORD_GONE
} from '@main/services/phone/inbox/edit-guard'
import { DEBT_ROW, MONEY_CHANGED } from '@main/services/phone/inbox/apply-edit-finance'
import { ITEM_NOT_IN, NOT_TEMPLATE } from '@main/services/phone/inbox/apply-edit'
import { PHONE_HIDDEN_LINK } from '@main/services/phone/safe-text'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

type Op = Parameters<InboxSetup['send']>[0]

/** Sends and takes; the ledger row's state and message. */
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

/** A later write gets a later `updatedAt`. */
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 5))

describe('records', () => {
  it('only the sent fields change; an older version or a deleted record is refused', async () => {
    const ideas = s.ideas.api()
    const idea = await ideas.create({ title: 'Ідея', body: 'текст', impact: 2 })
    await tick()
    await applied({
      type: 'idea.update',
      id: idea.id,
      baseUpdatedAt: idea.updatedAt,
      title: 'Нова'
    })
    const after = await ideas.get(idea.id)
    expect(after).toMatchObject({ title: 'Нова', body: 'текст', impact: 2 })
    // The phone's copy still has the first version.
    expect(
      await run({ type: 'idea.update', id: idea.id, baseUpdatedAt: idea.updatedAt, body: 'x' })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
    expect((await ideas.get(idea.id))?.body).toBe('текст')
    await ideas.remove(idea.id)
    expect(
      await run({ type: 'idea.update', id: idea.id, baseUpdatedAt: after!.updatedAt, body: 'x' })
    ).toEqual({ state: 'rejected', message: RECORD_GONE })
  })

  it('note, ШІ-база, library, bookmark, word, question, template, client', async () => {
    const k = s.knowledge
    const note = await k.notesApi().create({ title: 'Н', body: 'б' })
    await applied({ type: 'note.update', id: note.id, baseUpdatedAt: note.updatedAt, folder: 'Ф' })
    expect(await k.notesApi().get(note.id)).toMatchObject({ title: 'Н', folder: 'Ф' })

    const ai = await k.claudeApi().create({ kind: 'note', title: 'Т' })
    await applied({ type: 'claude.update', id: ai.id, baseUpdatedAt: ai.updatedAt, works: true })
    expect((await k.claudeApi().get(ai.id))?.works).toBe(true)

    const lib = await k.librariesApi().create({ name: 'zod' })
    await applied({
      type: 'library.update',
      id: lib.id,
      baseUpdatedAt: lib.updatedAt,
      docsUrl: 'https://zod.dev'
    })
    expect((await k.librariesApi().get(lib.id))?.docsUrl).toBe('https://zod.dev')

    const bm = await k.bookmarksApi().create({ title: 'Сайт', url: 'https://a.test' })
    await applied({
      type: 'bookmark.update',
      id: bm.id,
      baseUpdatedAt: bm.updatedAt,
      url: 'https://b.test',
      kind: 'video'
    })
    expect(await k.bookmarksApi().get(bm.id)).toMatchObject({
      url: 'https://b.test/',
      kind: 'video'
    })

    const word = await s.v.api.english.create({ term: 'rollout', translation: 'в' })
    await applied({
      type: 'word.update',
      id: word.id,
      baseUpdatedAt: word.updatedAt,
      translation: 'викатка'
    })
    expect((await s.v.api.english.get(word.id))?.translation).toBe('викатка')

    const q = await s.v.api.jobs.createQuestion({ question: 'Що?' })
    await applied({ type: 'question.update', id: q.id, baseUpdatedAt: q.updatedAt, difficulty: 3 })
    expect((await s.v.api.jobs.question(q.id))?.difficulty).toBe(3)

    const t = await s.v.api.templates.create({ title: 'Привіт', body: 'a' })
    await applied({ type: 'template.update', id: t.id, baseUpdatedAt: t.updatedAt, body: 'b' })
    expect(await s.v.api.templates.get(t.id)).toMatchObject({ body: 'b', purpose: t.purpose })

    const c = await s.v.api.clients.create({ name: 'ACME' })
    await applied({ type: 'client.update', id: c.id, baseUpdatedAt: c.updatedAt, company: 'Inc' })
    expect(await s.v.api.clients.get(c.id)).toMatchObject({ name: 'ACME', company: 'Inc' })
  })

  it('a project: the amount goes where the billing keeps it; a gone client is refused', async () => {
    const p = await s.v.api.projects.create({ title: 'Сайт', billing: 'fixed', fixedPrice: 100 })
    await applied({ type: 'project.update', id: p.id, baseUpdatedAt: p.updatedAt, amount: 250 })
    const fixed = await s.v.api.projects.get(p.id)
    expect(fixed).toMatchObject({ fixedPrice: 250, rate: 0 })
    await tick()
    await applied({
      type: 'project.update',
      id: p.id,
      baseUpdatedAt: fixed!.updatedAt,
      billing: 'hourly',
      amount: 30
    })
    const hourly = await s.v.api.projects.get(p.id)
    expect(hourly).toMatchObject({ billing: 'hourly', rate: 30, fixedPrice: 250 })
    expect(
      await run({
        type: 'project.update',
        id: p.id,
        baseUpdatedAt: hourly!.updatedAt,
        clientId: 'AAAAAAAAAAAAAAAAAAAAAA'
      })
    ).toMatchObject({ state: 'rejected' })
  })

  it('links the phone’s copy hid come back in place; some of them removed is refused', async () => {
    s.sections.splice(s.sections.indexOf('debts'), 1)
    const debt = await s.fin.debts.api().create({ title: 'Банк', startBalance: 100, startAt: 1 })
    const link = `[Банк](vault:debt/${debt.id})`
    const notes = s.knowledge.notesApi()
    const note = await notes.create({ title: 'Н', body: `до ${link} і ${link}` })
    const H = PHONE_HIDDEN_LINK
    await applied({
      type: 'note.update',
      id: note.id,
      baseUpdatedAt: note.updatedAt,
      body: `спершу ${H}, потім ${H}.`
    })
    const kept = await notes.get(note.id)
    expect(kept?.body).toBe(`спершу ${link}, потім ${link}.`)
    expect(
      await run({
        type: 'note.update',
        id: note.id,
        baseUpdatedAt: kept!.updatedAt,
        body: `лише ${H}`
      })
    ).toEqual({ state: 'rejected', message: HIDDEN_LINKS })
    await applied({
      type: 'note.update',
      id: note.id,
      baseUpdatedAt: kept!.updatedAt,
      body: 'без посилань'
    })
    expect((await notes.get(note.id))?.body).toBe('без посилань')
  })

  it('a placeholder where nothing is hidden any more (Борги switched on) is refused, not saved', async () => {
    const debt = await s.fin.debts.api().create({ title: 'Банк', startBalance: 100, startAt: 1 })
    const link = `[Банк](vault:debt/${debt.id})`
    const notes = s.knowledge.notesApi()
    const note = await notes.create({ title: 'Н', body: `до ${link}` })
    // The phone saw it with Борги off; they are on now.
    expect(
      await run({
        type: 'note.update',
        id: note.id,
        baseUpdatedAt: note.updatedAt,
        body: `до ${PHONE_HIDDEN_LINK} і ще`
      })
    ).toEqual({ state: 'rejected', message: HIDDEN_LINKS_SHOWN })
    expect((await notes.get(note.id))?.body).toBe(`до ${link}`)
  })
})

describe('checklists', () => {
  it('a template’s name and item texts; a run and a gone item are refused', async () => {
    const tpl = await s.v.api.checklists.importTemplate({
      title: 'Деплой',
      sections: [{ items: ['Тести', 'Збірка'] }]
    })
    const full = (await s.v.api.checklists.get(tpl.id))!
    await applied({
      type: 'checklist.update',
      id: tpl.id,
      baseUpdatedAt: full.updatedAt,
      title: 'Реліз',
      items: [
        { id: full.items[0].id, text: 'Тести' },
        { id: full.items[1].id, text: 'Збірка й підпис' }
      ]
    })
    const after = (await s.v.api.checklists.get(tpl.id))!
    expect(after.title).toBe('Реліз')
    expect(after.items.map((i) => i.text)).toEqual(['Тести', 'Збірка й підпис'])
    expect(
      await run({
        type: 'checklist.update',
        id: tpl.id,
        baseUpdatedAt: after.updatedAt,
        items: [{ id: 'AAAAAAAAAAAAAAAAAAAAAA', text: 'x' }]
      })
    ).toEqual({ state: 'rejected', message: ITEM_NOT_IN })
    const run1 = await s.v.api.checklists.instantiate({ templateId: tpl.id, title: 'Прогін' })
    const r = (await s.v.api.checklists.get(run1.id))!
    expect(
      await run({ type: 'checklist.update', id: r.id, baseUpdatedAt: r.updatedAt, title: 'x' })
    ).toEqual({ state: 'rejected', message: NOT_TEMPLATE })
  })

  it('an item the module refuses refuses the whole change: the name stays as it was', async () => {
    s.sections.splice(s.sections.indexOf('debts'), 1)
    const debt = await s.fin.debts.api().create({ title: 'Банк', startBalance: 100, startAt: 1 })
    const tpl = await s.v.api.checklists.importTemplate({
      title: 'Деплой',
      sections: [{ items: [`Сплатити [Банк](vault:debt/${debt.id})`] }]
    })
    const full = (await s.v.api.checklists.get(tpl.id))!
    // Fits the phone's limit with the placeholder; with the link back it is over the module's.
    const text = `${'я'.repeat(1000 - PHONE_HIDDEN_LINK.length)}${PHONE_HIDDEN_LINK}`
    expect(
      await run({
        type: 'checklist.update',
        id: tpl.id,
        baseUpdatedAt: full.updatedAt,
        title: 'Реліз',
        items: [{ id: full.items[0].id, text }]
      })
    ).toMatchObject({ state: 'rejected' })
    expect((await s.v.api.checklists.get(tpl.id))?.title).toBe('Деплой')
  })
})

describe('Фінанси', () => {
  it('income and an expense by the fields the phone saw', async () => {
    const f = s.fin.api()
    const at = s.clock.now
    const inc = await f.createIncome({ title: 'Продаж', amount: 500, at })
    const base = { title: 'Продаж', amount: 500, currency: 'UAH', kind: 'other', at, note: '' }
    await applied({ type: 'income.update', id: inc.id, base, amount: 600 })
    const range = { from: at, to: at }
    expect((await f.incomes(range))[0]).toMatchObject({ amount: 600, title: 'Продаж' })
    // The phone saw 500: changed since.
    expect(await run({ type: 'income.update', id: inc.id, base, note: 'x' })).toEqual({
      state: 'rejected',
      message: MONEY_CHANGED
    })
    const exp = await f.createExpense({ title: 'Кава', amount: 3, currency: 'EUR', at })
    const ebase = { title: 'Кава', amount: 3, currency: 'EUR', category: 'other', at, note: '' }
    await applied({ type: 'expense.update', id: exp.id, base: ebase, category: 'fun' })
    expect((await f.expenses(range))[0]).toMatchObject({ category: 'fun', amount: 3 })
  })

  it('a debt’s interest row is never edited from the phone', async () => {
    const debts = s.fin.debts.api()
    const at = s.clock.now
    const d = await debts.create({ title: 'Банк', startBalance: 1000, startAt: at - 1 })
    await debts.addEntry({ debtId: d.id, kind: 'interest', at, amount: 10 })
    const row = (await s.fin.api().expenses({ from: at, to: at })).find((e) => e.debtId)
    expect(row).toBeTruthy()
    const base = {
      title: row!.title,
      amount: row!.amount,
      currency: row!.currency,
      category: row!.category,
      at: row!.at,
      note: row!.note
    }
    expect(await run({ type: 'expense.update', id: row!.id, base, amount: 1 })).toEqual({
      state: 'rejected',
      message: DEBT_ROW
    })
  })

  it('a debt and a plan through their own updates (their rules hold)', async () => {
    const debts = s.fin.debts.api()
    const d = await debts.create({ title: 'Друг', direction: 'owed', startBalance: 50, startAt: 1 })
    await applied({ type: 'debt.update', id: d.id, baseUpdatedAt: d.updatedAt, note: 'до літа' })
    const d2 = (await debts.get(d.id))!
    expect(d2).toMatchObject({ note: 'до літа', startBalance: 50 })
    // A card can't be owed to me — refused as on the computer.
    expect(
      await run({ type: 'debt.update', id: d.id, baseUpdatedAt: d2.updatedAt, kind: 'card' })
    ).toMatchObject({ state: 'rejected' })
    const plans = s.fin.plans.api()
    const p = await plans.create({
      title: 'Ноутбук',
      amount: 1000,
      deadline: '2027-12',
      startMonth: '2026-12'
    })
    await applied({ type: 'plan.update', id: p.id, baseUpdatedAt: p.updatedAt, amount: 1500 })
    expect(await plans.get(p.id)).toMatchObject({ amount: 1500, kind: 'save' })
    // The kind is not the phone's to change: the schema refuses the field.
    expect(
      await run({
        type: 'plan.update',
        id: p.id,
        baseUpdatedAt: p.updatedAt,
        kind: 'payoff'
      } as unknown as Op)
    ).toMatchObject({ state: 'rejected' })
  })
})
