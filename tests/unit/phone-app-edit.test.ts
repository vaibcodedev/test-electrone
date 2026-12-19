/**
 * «Редагувати» in the phone app: every edit form opens on a record of Vault's own snapshot with its values, sends only
 * what changed with the version seen, and Vault applies it; a change waiting on the phone shows over the record and
 * the next change of it joins the waiting one; a change of a record changed on the computer since is refused.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PhoneOutbox } from '@shared/domain/phone/outbox'
import { MemoryOutboxStorage } from '@shared/domain/phone/outbox-types'
import { isEditOp, PHONE_EDIT_OPS, type PhoneEditOpType } from '@shared/domain/phone/ops-edit'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import {
  buildOp,
  FORMS,
  unchanged,
  visibleFields,
  type Draft,
  type FormContext,
  type FormSpec
} from '../../src/mobile/model/forms'
import { editKey, editTarget, markEdited, withPhoneEdits } from '../../src/mobile/model/edits'
import { recordActions } from '../../src/mobile/model/record-actions'
import { sectionViews, findEntry } from '../../src/mobile/model/sections'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

/** One record of every kind the phone can change, and Vault's snapshot of them (accepting changes). */
async function seeded(): Promise<{
  snapshot: PhoneSnapshot
  ids: Record<PhoneEditOpType, string>
}> {
  const at = s.clock.now
  const k = s.knowledge
  const client = await s.v.api.clients.create({ name: 'Bloom Store' })
  const tpl = await s.v.api.checklists.importTemplate({
    title: 'Деплой',
    sections: [{ items: ['Тести', 'Версія'] }]
  })
  const ids: Record<PhoneEditOpType, string> = {
    'checklist.update': tpl.id,
    'template.update': (await s.v.api.templates.create({ title: 'Привіт', body: 'a' })).id,
    'client.update': client.id,
    'project.update': (await s.v.api.projects.create({ title: 'Магазин', clientId: client.id })).id,
    'income.update': (await s.fin.api().createIncome({ title: 'Продаж', amount: 5, at })).id,
    'regular-income.update': (
      await s.fin.api().createRegularIncome({ title: 'Зарплата', amount: 1000 })
    ).id,
    'expense.update': (await s.fin.api().createExpense({ title: 'Кава', amount: 3, at })).id,
    'subscription.update': (
      await s.fin.api().createSubscription({ title: 'Хостинг', amount: 10, startedAt: at })
    ).id,
    'debt.update': (
      await s.fin.debts.api().create({ title: 'Кредитка', startBalance: 1000, startAt: at - 1 })
    ).id,
    'plan.update': (
      await s.fin.plans.api().create({
        title: 'Ноутбук',
        amount: 50_000,
        deadline: '2027-10',
        startMonth: '2026-12'
      })
    ).id,
    'idea.update': (await s.ideas.api().create({ title: 'Ідея' })).id,
    'note.update': (await k.notesApi().create({ title: 'Нотатка' })).id,
    'claude.update': (await k.claudeApi().create({ kind: 'note', title: 'Промт' })).id,
    'library.update': (await k.librariesApi().create({ name: 'zod' })).id,
    'bookmark.update': (
      await k.bookmarksApi().create({ title: 'Сайт', url: 'https://example.com/a' })
    ).id,
    'word.update': (await s.v.api.english.create({ term: 'rollout', translation: 'в' })).id,
    'question.update': (await s.v.api.jobs.createQuestion({ question: 'Що таке замикання?' })).id,
    'problem.update': (await k.problemsApi().create({ title: 'Hover на телефоні' })).id,
    'event.update': (await s.v.api.events.create({ title: 'Дзвінок', startAt: at + 86_400_000 }))
      .id,
    'card.update': await (async () => {
      const board = await s.v.api.boards.create({ title: 'Робота' })
      const [col] = s.v.boards.columns(board.id)
      return (await s.v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Задача' }))
        .id
    })(),
    'application.update': (await s.v.api.jobs.create({ title: 'Frontend', companyName: 'Bloom' }))
      .id,
    'stage.update': await (async () => {
      const app = await s.v.api.jobs.create({ title: 'Backend', companyName: 'Acme' })
      return (
        await s.v.api.jobs.addStage({ applicationId: app.id, kind: 'hr', at: at + 3_600_000 })
      ).id
    })(),
    'proposal.update': (
      await s.v.api.proposals.create({
        platformId: (await s.v.api.platforms.create({ name: 'Upwork' })).id,
        jobTitle: 'Shopify'
      })
    ).id
  }
  return { snapshot: await snapshotNow(), ids }
}

async function snapshotNow(): Promise<PhoneSnapshot> {
  return buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms: [], edits: true }
  )
}

/** The form's first text field, changed as a person would. */
function changed(spec: FormSpec, ctx: FormContext): { draft: Draft; field: string } {
  const draft = spec.initial(ctx)
  const f = visibleFields(spec, ctx, draft).find((x) => x.kind === 'text' || x.kind === 'area')!
  return {
    draft: { ...draft, [f.name]: `${String(draft[f.name] ?? '')} (з телефона)` },
    field: f.name
  }
}

describe('edit forms', () => {
  it('every one opens on its record, sends only the change and Vault applies it', async () => {
    const { snapshot, ids } = await seeded()
    for (const op of PHONE_EDIT_OPS) {
      const spec = FORMS[op]
      const ctx: FormContext = { snapshot, target: ids[op], now: s.clock.now }
      expect(spec.unavailable?.(ctx) ?? null, op).toBeNull()
      expect(unchanged(spec, ctx, spec.initial(ctx)), op).toBe(true)
      const { draft, field } = changed(spec, ctx)
      const input = buildOp(spec, ctx, draft) as Record<string, unknown>
      const sent = Object.keys(input).filter(
        (k) => !['type', 'id', 'baseUpdatedAt', 'base', 'applicationId'].includes(k)
      )
      // A checklist item's field goes as the item's text.
      expect(sent, op).toEqual([field.startsWith('item:') ? 'items' : field])
      expect(phoneOpSchema.safeParse(input).success, op).toBe(true)
      const id = await s.send(input as Parameters<InboxSetup['send']>[0])
      await s.take()
      const row = s.ledger.get(id)
      expect(row?.state, `${op}: ${row?.message}`).toBe('applied')
    }
    expect((await s.ideas.api().get(ids['idea.update']))?.title).toBe('Ідея (з телефона)')
    expect((await s.v.api.checklists.get(ids['checklist.update']))?.title).toBe(
      'Деплой (з телефона)'
    )
  })

  it('offered on a record only when Vault takes changes; never on a debt’s interest row', async () => {
    const { snapshot, ids } = await seeded()
    const key = editKey('project.update', ids['project.update'])
    expect(editTarget('clients', key, snapshot)).toEqual({
      op: 'project.update',
      id: ids['project.update']
    })
    expect(recordActions('ideas', ids['idea.update'], snapshot).map((a) => a.label)).toEqual([
      'Редагувати'
    ])
    const old = { ...snapshot, inbox: { ...snapshot.inbox!, edits: undefined } }
    expect(editTarget('ideas', ids['idea.update'], old)).toBeNull()
    const items = snapshot.sections.expenses!.items.map((e) => ({ ...e, debt: true }))
    const interest = {
      ...snapshot,
      sections: { ...snapshot.sections, expenses: { ...snapshot.sections.expenses!, items } }
    }
    expect(
      editTarget('expenses', editKey('expense.update', ids['expense.update']), interest)
    ).toBeNull()
  })

  it('a change waits over the record; the next one joins it; Vault refuses an outdated one', async () => {
    const { snapshot, ids } = await seeded()
    const outbox = new PhoneOutbox(new MemoryOutboxStorage(), s.cloud.fetch, {
      url: 'https://x.test',
      read: 'r'
    })
    const id = ids['idea.update']
    const base = snapshot.sections.ideas!.find((i) => i.id === id)!.updatedAt
    await outbox.add({ type: 'idea.update', id, baseUpdatedAt: base, title: 'Нова назва' })
    const view = { entries: outbox.entries(), recent: [] }
    const shown = withPhoneEdits(snapshot, view)
    expect(shown.sections.ideas!.find((i) => i.id === id)?.title).toBe('Нова назва')
    const entry = findEntry(
      markEdited(sectionViews(shown), view).find((v) => v.id === 'ideas')!,
      id
    )
    expect(entry?.marks?.[0].text).toBe('Зміна чекає на Vault')

    // The form opens on the waiting change; its next change joins it, the first version kept.
    const ctx: FormContext = { snapshot: shown, target: id, now: s.clock.now, outbox: view }
    const draft = { ...FORMS['idea.update'].initial(ctx), body: 'опис' }
    expect(FORMS['idea.update'].initial(ctx).title).toBe('Нова назва')
    await outbox.add(buildOp(FORMS['idea.update'], ctx, draft))
    expect(outbox.entries().map((e) => e.op)).toEqual([
      { type: 'idea.update', id, baseUpdatedAt: base, title: 'Нова назва', body: 'опис' }
    ])

    // Changed on the computer meanwhile: Vault refuses, nothing is overwritten.
    await new Promise((r) => setTimeout(r, 5))
    await s.ideas.api().update({ id, patch: { status: 'done' } })
    const sent = await s.send(outbox.entries()[0].op)
    await s.take()
    expect(s.ledger.get(sent)).toMatchObject({ state: 'rejected', message: EDITED_LATER })
    expect((await s.ideas.api().get(id))?.title).toBe('Ідея')
    expect(isEditOp(outbox.entries()[0].op.type)).toBe(true)
  })
})
