/**
 * Adding in the phone app, end to end without a browser: every form of the app, filled the way a person fills it,
 * makes an operation that Vault applies through its own create paths; the app's outbox over the real Worker — waiting,
 * applied, ticks over the snapshot, and what disconnecting leaves to be copied.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newDataKey, sealSnapshot, sha256 } from '@shared/domain/phone/crypto'
import { randomToken } from '@shared/domain/phone/encoding'
import { deriveInboxKey } from '@shared/domain/phone/inbox-crypto'
import { InboxIntake } from '@main/services/phone/inbox/intake'
import { phoneOpSchema, type PhoneOpInput } from '@shared/domain/phone/ops'
import { isEditOp } from '@shared/domain/phone/ops-edit'
import { encodePairingCode } from '@shared/domain/phone/pairing'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { DISCONNECTED, PhoneController, type ReadyState } from '../../src/mobile/lib/controller'
import { MemoryPhoneStorage } from '../../src/mobile/lib/memory-storage'
import { nameOf } from '../../src/mobile/lib/outbox-controller'
import {
  buildOp,
  FORMS,
  isEmpty,
  isRequired,
  missingOf,
  optionList,
  visibleFields,
  type Draft,
  type FormContext,
  type OpFormType
} from '../../src/mobile/model/forms'
import { opText } from '../../src/mobile/model/outbox-text'
import { pendingItems, withPhoneTicks } from '../../src/mobile/model/pending'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'
import { ORIGIN } from './support/phone'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

/** What a form's choice lists and targets come from: Vault's own snapshot of the test database. */
async function seeded(): Promise<{
  snapshot: PhoneSnapshot
  ids: {
    template: string
    debt: string
    plan: string
    regular: string
    payment: string
    card: string
    application: string
  }
}> {
  const t = await s.v.api.checklists.importTemplate({
    title: 'Деплой',
    sections: [{ title: 'Перед релізом', items: ['Тести', 'Версія'] }]
  })
  await s.v.api.platforms.create({ name: 'Upwork' })
  const client = await s.v.api.clients.create({ name: 'Bloom Store' })
  await s.v.api.projects.create({ title: 'Магазин', clientId: client.id })
  const debt = await s.fin.debts.api().create({
    title: 'Кредитка',
    kind: 'card',
    startBalance: 1000,
    startAt: s.clock.now - 86_400_000
  })
  const plan = await s.fin.plans.api().create({
    title: 'Ноутбук',
    kind: 'save',
    amount: 50_000,
    deadline: '2027-10',
    startMonth: '2026-12'
  })
  const regular = await s.fin
    .api()
    .createRegularIncome({ title: 'Зарплата', amount: 1000, period: 'week', weekday: 1 })
  const payment = await s.fin.api().createSubscription({ title: 'Хостинг', amount: 10 })
  const board = await s.v.api.boards.create({ title: 'Робота' })
  const [col] = s.v.boards.columns(board.id)
  const card = await s.v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Задача' })
  const job = await s.v.api.jobs.create({ title: 'Frontend', companyName: 'Bloom' })
  const platforms = (await s.v.api.platforms.list()).map((p) => ({ id: p.id, name: p.name }))
  const snapshot = await buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms }
  )
  return {
    snapshot,
    ids: {
      template: t.id,
      debt: debt.id,
      plan: plan.id,
      regular: `ri-${regular.id}@2026-12`,
      payment: `r-${payment.id}@2026-12`,
      card: card.id,
      application: job.id
    }
  }
}

/** A form filled as a person would: the required fields, and a choice in every list. */
function filled(op: OpFormType, ctx: FormContext): Draft {
  const spec = FORMS[op]
  let draft = spec.initial(ctx)
  for (const f of visibleFields(spec, ctx, draft)) {
    const empty = isEmpty(draft[f.name])
    if (f.kind === 'choice' && empty) {
      const first = optionList(f, ctx, draft)[0]
      if (first) draft = { ...draft, [f.name]: first.value }
      if (spec.derive) draft = spec.derive(f.name, draft, ctx)
    } else if (empty && (isRequired(op, f, draft) || missingOf(spec, ctx, draft).includes(f.label)))
      draft = {
        ...draft,
        [f.name]:
          f.kind === 'number'
            ? 100
            : f.kind === 'date'
              ? s.clock.now
              : f.name === 'url'
                ? 'https://example.com/page'
                : `${spec.title} з телефона`
      }
  }
  expect(missingOf(spec, ctx, draft), op).toEqual([])
  return draft
}

describe('phone forms', () => {
  it('every form makes an operation Vault applies', async () => {
    const { snapshot, ids } = await seeded()
    const targets: Partial<Record<OpFormType, string>> = {
      'debt.repay': ids.debt,
      'debt.entry': ids.debt,
      'plan.contribute': ids.plan,
      'checklist.start': ids.template,
      'regular-income.receive': ids.regular,
      'subscription.pay': ids.payment,
      'card.move': ids.card,
      'card.subtask': ids.card,
      'stage.create': ids.application
    }
    // Changes of records: phone-app-edit.test.ts.
    for (const op of (Object.keys(FORMS) as OpFormType[]).filter((o) => !isEditOp(o))) {
      const ctx: FormContext = { snapshot, target: targets[op], now: s.clock.now }
      expect(FORMS[op].unavailable?.(ctx) ?? null, op).toBeNull()
      const input = buildOp(FORMS[op], ctx, filled(op, ctx))
      expect(phoneOpSchema.safeParse(input).success, op).toBe(true)
      const id = await s.send(input)
      await s.take()
      const row = s.ledger.get(id)
      expect(row?.state, `${op}: ${row?.message}`).toBe('applied')
    }
    // A section's own list: the run is named after its template and the day.
    const runs = (await s.v.api.checklists.list({ kind: 'run' })) as { title: string }[]
    expect(runs.map((r) => r.title)).toEqual([expect.stringMatching(/^Деплой — /)])
  })

  it('a debt shows the fields of its kind only, and sends nothing else', async () => {
    const { snapshot } = await seeded()
    const ctx: FormContext = { snapshot, now: s.clock.now }
    const draft = { ...FORMS['debt.create'].initial(ctx), title: 'Друг', startBalance: 500 }
    const names = (kind: string): string[] =>
      visibleFields(FORMS['debt.create'], ctx, { ...draft, kind }).map((f) => f.name)
    expect(names('card')).toContain('graceUntil')
    expect(names('plain')).not.toContain('graceUntil')
    const op = buildOp(FORMS['debt.create'], ctx, { ...draft, graceUntil: 5 }) as Record<
      string,
      unknown
    >
    expect(op.graceUntil).toBeUndefined()
    expect(op.dueAt).toBeNull()
  })

  it('a notice names an entry by a short title, never the whole long one', () => {
    expect(nameOf({ type: 'idea.create', title: 'Ідея в метро' })).toBe('Нова ідея «Ідея в метро»')
    const long = nameOf({
      type: 'idea.create',
      title: 'Плагін для Shopify: швидкі превью колекцій із метафілдів і кешем у KV на весь магазин'
    })
    expect(long).toBe('Нова ідея «Плагін для Shopify: швидкі превью…»')
  })

  it('a refused entry can be copied as text', () => {
    const text = opText(
      phoneOpSchema.parse({
        type: 'expense.create',
        title: 'Кава',
        amount: 85.5,
        currency: 'UAH',
        category: 'fun',
        at: Date.UTC(2026, 11, 10)
      })
    )
    expect(text).toContain('Витрата')
    expect(text).toContain('На що: Кава')
    expect(text).toContain('Сума: 85.5')
    expect(text).toContain('Категорія: Розваги')
  })
})

describe('phone app outbox', () => {
  /** The phone paired to the test Worker, with Vault's snapshot (and its inbox) published. */
  async function phone(): Promise<{
    app: PhoneController
    storage: MemoryPhoneStorage
    vault: () => Promise<void>
    /** Vault takes what was sent and answers, without publishing a newer snapshot yet. */
    take: () => Promise<void>
    publish: () => Promise<void>
  }> {
    const { snapshot } = await seeded()
    const key = newDataKey()
    const read = randomToken()
    const inboxKey = await deriveInboxKey(key)
    await s.writer.setReader(await sha256(read))
    let at = s.clock.now
    const publish = async (): Promise<void> => {
      const fresh = await buildSnapshot(
        { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
        PHONE_SECTIONS,
        ++at,
        't',
        { ...snapshot.inbox!, key: inboxKey }
      )
      await s.writer.publish(await sealSnapshot(JSON.stringify(fresh), key))
    }
    await publish()
    const intake = new InboxIntake({
      ledger: s.ledger,
      api: () => s.api,
      sections: () => s.sections,
      now: () => s.clock.now
    })
    const storage = new MemoryPhoneStorage()
    const app = new PhoneController(storage, s.cloud.fetch, ORIGIN)
    expect(
      await app.pair(encodePairingCode({ v: 1, url: ORIGIN, read, key, caps: ['read'] }))
    ).toBeNull()
    await app.refresh()
    return {
      app,
      storage,
      publish,
      take: () => intake.cycle(s.writer, inboxKey).then(() => undefined),
      vault: async () => {
        await intake.cycle(s.writer, inboxKey)
        await publish()
      }
    }
  }
  const ready = (app: PhoneController): ReadyState => app.getState() as ReadyState
  const idea: PhoneOpInput = { type: 'idea.create', title: 'Ідея в метро' }

  it('waits on the phone, is applied by Vault and shows up with the next snapshot', async () => {
    const p = await phone()
    await p.app.add(idea)
    await p.app.refresh()
    const view = ready(p.app).outbox.getView()
    expect(view.entries.map((e) => [e.op.type, e.state])).toEqual([['idea.create', 'sent']])
    expect(p.storage.queue).toHaveLength(1)
    const snap = ready(p.app).snapshot!
    expect(pendingItems('ideas', snap, view).map((i) => [i.title, i.state])).toEqual([
      ['Ідея в метро', 'waiting']
    ])

    await p.vault()
    await p.app.refresh()
    expect(ready(p.app).outbox.getView().entries).toEqual([])
    expect(ready(p.app).snapshot?.sections.ideas?.map((i) => i.title)).toEqual(['Ідея в метро'])
    // Already in the snapshot on screen: no second «just added» card.
    expect(pendingItems('ideas', ready(p.app).snapshot!, ready(p.app).outbox.getView())).toEqual([])
  })

  it('a tick shows at once and is kept by Vault', async () => {
    const p = await phone()
    const template = ready(p.app).snapshot!.sections.checklists![0]
    await p.app.add({ type: 'checklist.start', templateId: template.id, title: 'Реліз' })
    // Sent before Vault looks (adding sends in the background: Vault could look too early).
    await p.app.refresh()
    await p.vault()
    await p.app.refresh()
    const run = ready(p.app).snapshot!.sections.checklists!.find((c) => c.kind === 'run')!
    await p.app.tick({ run: run.id }, run.items[1].id!, true)
    const shown = withPhoneTicks(ready(p.app).snapshot!, ready(p.app).outbox.getView())
    expect(shown.sections.checklists!.find((c) => c.id === run.id)?.done).toBe(1)
    await p.app.refresh()
    await p.vault()
    await p.app.refresh()
    const kept = ready(p.app).snapshot!.sections.checklists!.find((c) => c.id === run.id)!
    expect(kept.items.map((i) => i.done)).toEqual([false, true])
  })

  it('a tick in a run started here shows at once, also when Vault’s run arrives before the tick', async () => {
    const p = await phone()
    const template = ready(p.app).snapshot!.sections.checklists![0]
    const start = (await p.app.add({
      type: 'checklist.start',
      templateId: template.id,
      title: 'Реліз'
    }))!
    await p.app.refresh()
    const view = (): ReturnType<ReadyState['outbox']['getView']> => ready(p.app).outbox.getView()
    expect(view().entries.map((e) => e.state)).toEqual(['sent'])
    const pendingRun = (): { done: number } | undefined => {
      const run = pendingItems('checklists', ready(p.app).snapshot!, view()).find((i) => i.run)?.run
      return run && { done: run.progress?.done ?? 0 }
    }

    // Sent: the tick is an entry of its own, the run started here shows it.
    await p.app.tick({ startOp: start.id }, template.items[0].id!, true)
    expect(pendingRun()).toEqual({ done: 1 })

    // Vault starts the run (the tick is not taken yet) and answers; its snapshot comes later.
    await p.app.refresh()
    await p.take()
    await p.app.refresh()
    expect(pendingRun()).toEqual({ done: 1 })
    await p.app.tick({ startOp: start.id }, template.items[1].id!, true)
    await p.publish()
    await p.app.refresh()

    // The run is Vault's now: the ticks made here stay on it until Vault shows them back.
    const shown = withPhoneTicks(ready(p.app).snapshot!, view())
    const run = shown.sections.checklists!.find((c) => c.kind === 'run')!
    expect(run.items.slice(0, 2).map((i) => i.done)).toEqual([true, true])
    expect(view().runs[start.id]).toEqual({ run: run.id, template: template.id })
  })

  it('offline it waits, and goes once the network is back', async () => {
    const p = await phone()
    s.cloud.offline = true
    await p.app.add(idea)
    await p.app.refresh()
    expect(ready(p.app).outbox.getView()).toMatchObject({ problem: 'offline' })
    expect(ready(p.app).outbox.getView().entries[0].state).toBe('queued')
    s.cloud.offline = false
    await p.app.refresh()
    expect(ready(p.app).outbox.getView()).toMatchObject({ problem: null })
    expect(ready(p.app).outbox.getView().entries[0].state).toBe('sent')
  })

  it('disconnected in Vault (401): what never reached Vault is kept to be copied', async () => {
    const p = await phone()
    s.cloud.offline = true
    await p.app.add(idea)
    s.cloud.offline = false
    await s.writer.setReader(await sha256(randomToken()))
    await p.app.refresh()
    const state = p.app.getState()
    expect(state).toMatchObject({ status: 'unpaired', notice: DISCONNECTED })
    expect(state.status === 'unpaired' && state.lost.map((e) => e.op.type)).toEqual(['idea.create'])
    expect(p.storage.paired).toBeNull()
    expect(p.storage.queue).toEqual([])
    expect(p.storage.aside).toHaveLength(1)

    const again = new PhoneController(p.storage, s.cloud.fetch, ORIGIN)
    await again.start()
    expect(again.getState()).toMatchObject({
      status: 'unpaired',
      lost: [{ op: { title: 'Ідея в метро' } }]
    })
    await again.forgetLost()
    expect(again.getState()).toMatchObject({ lost: [] })
    expect(p.storage.aside).toEqual([])
  })

  it('kept by another version of the app and not taken by this one: shown to copy, not dropped', async () => {
    const p = await phone()
    await p.app.add(idea)
    await p.app.refresh()
    const [kept] = p.storage.queue
    const future = {
      ...kept,
      id: 'future-entry-id-000001',
      op: { type: 'future.create', title: 'З новішої версії' } as unknown as typeof kept.op
    }
    p.storage.queue = [kept, future]
    const again = new PhoneController(p.storage, s.cloud.fetch, ORIGIN)
    await again.start()
    expect(
      ready(again)
        .outbox.getView()
        .entries.map((e) => e.id)
    ).toEqual([kept.id])
    expect(ready(again).lost.map((e) => e.id)).toEqual([future.id])
    expect(p.storage.queue.map((e) => e.id)).toEqual([kept.id])
    // Disconnected later, it is still among what can be copied.
    await again.disconnect()
    const state = again.getState()
    expect(state.status === 'unpaired' && state.lost.map((e) => e.id)).toEqual([future.id, kept.id])
  })
})
