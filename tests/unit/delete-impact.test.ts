/**
 * What a delete takes along (`trash.impact`, descriptor `deleteImpact`) on a real database: counts per entity, time
 * and files of any record, rows that stay without the record, «Очистити кошик» summed without doubles — and the words
 * of the confirmations (`lib/format/delete-impact.ts`), never shown when nothing goes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { attachments, timeRecords } from '@main/db/schema'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { IdeasModule } from '@main/domains/ideas'
import { newId, now } from '@main/core/util'
import type { EntityRef } from '@shared/domain/common'
import type { ImpactItem } from '@shared/domain/system'
import { addMonths, monthOf } from '@shared/domain/plans'
import {
  deleteTitle,
  emptyTrashText,
  purgeImpactText,
  trashImpactText
} from '@/lib/format/delete-impact'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let fin: FinanceModule
beforeEach(() => {
  v = openVault()
  fin = new FinanceModule(v.m, new FreelanceModule(v.m, v.crm))
  v.registry.register(fin.debts.descriptor)
  v.registry.register(fin.plans.descriptor)
})
afterEach(() => v.close())

const impact = (ref?: EntityRef): ImpactItem[] => v.trash.impact(ref)

/** A file row of a record (no file on disk is needed to count it). */
function attach(ref: EntityRef): void {
  v.db.orm
    .insert(attachments)
    .values({
      id: newId(),
      entityType: ref.type,
      entityId: ref.id,
      path: `x/${newId()}.txt`,
      originalName: 'a.txt',
      mime: 'text/plain',
      size: 1,
      createdAt: now()
    })
    .run()
}

/** A finished stretch of time on a record. */
function track(ref: EntityRef): void {
  const at = now() - 3_600_000
  v.db.orm
    .insert(timeRecords)
    .values({
      id: newId(),
      entityType: ref.type,
      entityId: ref.id,
      startedAt: at,
      endedAt: at + 1_800_000,
      minutes: 30,
      createdAt: at
    })
    .run()
}

describe('trash.impact: what goes along', () => {
  it('a client: its own accesses go, its live projects stay without it', async () => {
    const client = await v.api.clients.create({ name: 'Марта' })
    const p1 = await v.api.projects.create({ title: 'Сайт', clientId: client.id })
    const p2 = await v.api.projects.create({ title: 'Лендінг', clientId: client.id })
    await v.api.projects.create({ title: 'Чужий' })
    const cr = v.crm.credentialsApi()
    for (const label of ['Хостинг', 'Пошта'])
      await cr.create({ kind: 'account', clientId: client.id, label, secret: 'pw' })
    await cr.create({ kind: 'account', projectId: p1.id, label: 'Адмінка' })
    await v.api.projects.remove(p2.id)
    const got = impact({ type: 'client', id: client.id })
    expect(got).toEqual([
      { kind: 'credential', count: 2 },
      { kind: 'project', count: 1, detach: true }
    ])
    // Only counts cross to the renderer.
    expect(JSON.stringify(got)).not.toContain('pw')
    expect(JSON.stringify(got)).not.toContain('Хостинг')
  })

  it('a project: accesses, payment stages, time and files go; its boards stay without it', async () => {
    const p = await v.api.projects.create({ title: 'Сайт' })
    const ref = { type: 'project' as const, id: p.id }
    await v.crm.credentialsApi().create({ kind: 'account', projectId: p.id, label: 'FTP' })
    const pay = v.crm.paymentsApi()
    await pay.create({ projectId: p.id, amount: 100, currency: 'USD', status: 'expected' })
    await pay.create({ projectId: p.id, amount: 200, currency: 'USD', status: 'expected' })
    track(ref)
    track(ref)
    track(ref)
    attach(ref)
    await v.api.boards.create({ title: 'Дошка проєкту', projectId: p.id })
    expect(impact(ref)).toEqual([
      { kind: 'credential', count: 1 },
      { kind: 'payment', count: 2 },
      { kind: 'time', count: 3 },
      { kind: 'file', count: 1 },
      { kind: 'board', count: 1, detach: true }
    ])
  })

  it('a board: its live cards go, with their time and files; columns are its own structure', async () => {
    const b = await v.api.boards.create({ title: 'Спринт' })
    const cols = (await v.api.boards.details(b.id))!.columns
    const c1 = await v.api.cards.create({ boardId: b.id, columnId: cols[0].id, title: 'А' })
    await v.api.cards.create({ boardId: b.id, columnId: cols[0].id, title: 'Б' })
    const gone = await v.api.cards.create({ boardId: b.id, columnId: cols[0].id, title: 'В' })
    await v.api.cards.remove(gone.id)
    track({ type: 'card', id: c1.id })
    attach({ type: 'card', id: c1.id })
    attach({ type: 'board', id: b.id })
    expect(impact({ type: 'board', id: b.id })).toEqual([
      { kind: 'card', count: 2 },
      { kind: 'time', count: 1 },
      { kind: 'file', count: 2 }
    ])
  })

  it('a vacancy: its stages and their calendar events go; questions written for it stay', async () => {
    const a = await v.api.jobs.create({ title: 'Frontend' })
    await v.api.jobs.addStage({ applicationId: a.id, kind: 'screening', at: now() + 86_400_000 })
    await v.api.jobs.createQuestion({ question: 'Що таке замикання?', applicationId: a.id })
    expect(impact({ type: 'application', id: a.id })).toEqual([
      { kind: 'stage', count: 1 },
      { kind: 'event', count: 1 },
      { kind: 'question', count: 1, detach: true }
    ])
  })

  it('a company: its vacancies and questions stay without it', async () => {
    const co = await v.api.jobs.createCompany({ name: 'Acme' })
    await v.api.jobs.create({ title: 'Frontend', companyId: co.id })
    await v.api.jobs.create({ title: 'Backend', companyId: co.id })
    expect(impact({ type: 'company', id: co.id })).toEqual([
      { kind: 'application', count: 2, detach: true }
    ])
  })

  it('a debt: its history goes; a payoff plan that chose it stays without it', async () => {
    const debts = fin.debts.api()
    const d = await debts.create({
      title: 'Кредитка',
      kind: 'card',
      currency: 'UAH',
      startBalance: 10000,
      startAt: now() - 40 * 86_400_000
    })
    await debts.addEntry({ debtId: d.id, kind: 'repay', at: now() - 86_400_000, amount: 500 })
    await debts.addEntry({ debtId: d.id, kind: 'repay', at: now() - 3_600_000, amount: 300 })
    const month = monthOf(now())
    const plan = {
      kind: 'payoff' as const,
      amount: null,
      startMonth: addMonths(month, 1),
      deadline: addMonths(month, 8)
    }
    await fin.plans.api().create({ ...plan, title: 'Цей борг', debtIds: [d.id] })
    // «Every open Я винен» doesn't name it: it just covers the debts that remain.
    await fin.plans.api().create({ ...plan, title: 'Усі борги' })
    expect(impact({ type: 'debt', id: d.id })).toEqual([
      { kind: 'debtEntry', count: 2 },
      { kind: 'plan', count: 1, detach: true }
    ])
  })

  it('a finance plan: the money put aside for it goes along', async () => {
    const month = monthOf(now())
    const p = await fin.plans.api().create({
      title: 'Машина',
      amount: 200000,
      startMonth: addMonths(month, 1),
      deadline: addMonths(month, 8)
    })
    await fin.plans.api().contribute({ planId: p.id, amount: 3000, at: now() - 3_600_000 })
    expect(impact({ type: 'finplan', id: p.id })).toEqual([{ kind: 'contribution', count: 1 }])
  })

  it('an idea made into a board: the board stays without it', async () => {
    const ideas = new IdeasModule(v.m, v.boards)
    v.registry.register(ideas.descriptor)
    const idea = await ideas.api().create({ title: 'Застосунок' })
    expect(impact({ type: 'idea', id: idea.id })).toEqual([])
    await ideas.api().convertToBoard(idea.id)
    expect(impact({ type: 'idea', id: idea.id })).toEqual([
      { kind: 'board', count: 1, detach: true }
    ])
  })

  it('a record with nothing attached says nothing — no question is asked', async () => {
    const p = await v.api.projects.create({ title: 'Порожній' })
    const ref = { type: 'project' as const, id: p.id }
    expect(impact(ref)).toEqual([])
    expect(trashImpactText('project', impact(ref))).toBe('')
    expect(impact({ type: 'project', id: 'nope' })).toEqual([])
  })

  it('in the trash the same counts hold; «Очистити кошик» sums them once and leaves out what only stays behind', async () => {
    const client = await v.api.clients.create({ name: 'Марта' })
    const project = await v.api.projects.create({ title: 'Сайт', clientId: client.id })
    const live = await v.api.projects.create({ title: 'Живий', clientId: client.id })
    const cr = v.crm.credentialsApi()
    await cr.create({ kind: 'account', clientId: client.id, label: 'Хостинг' })
    // Owned by both: counted once in the sum.
    await cr.create({
      kind: 'account',
      clientId: client.id,
      projectId: project.id,
      label: 'Спільний'
    })
    await cr.create({ kind: 'account', projectId: live.id, label: 'Не чіпати' })
    track({ type: 'project', id: project.id })
    await v.api.clients.remove(client.id)
    await v.api.projects.remove(project.id)
    expect(impact({ type: 'project', id: project.id })).toEqual([
      { kind: 'credential', count: 1 },
      { kind: 'time', count: 1 }
    ])
    expect(impact()).toEqual([
      { kind: 'credential', count: 2 },
      { kind: 'time', count: 1 }
    ])
    v.trash.empty()
    expect(impact()).toEqual([])
  })
})

describe('the words of the confirmations', () => {
  const project: ImpactItem[] = [
    { kind: 'credential', count: 3 },
    { kind: 'payment', count: 2 },
    { kind: 'time', count: 5 },
    { kind: 'board', count: 1, detach: true }
  ]

  it('«У кошик»: what goes and comes back, secrets for good after 30 days, what stays', () => {
    expect(deleteTitle('project')).toBe('Видалити проєкт?')
    expect(deleteTitle('client')).toBe('Видалити клієнта?')
    expect(trashImpactText('project', project)).toBe(
      'Разом із проєктом у кошик підуть 3 доступи, 2 етапи оплати і 5 записів часу. Відновите проєкт — повернеться все. ' +
        'Через 30 днів у кошику доступи з паролями й ключами зникнуть назавжди. 1 дошка лишиться без проєкту.'
    )
    expect(trashImpactText('board', [{ kind: 'card', count: 1 }])).toBe(
      'Разом із дошкою у кошик піде 1 картка. Відновите дошку — повернеться все.'
    )
    expect(trashImpactText('board', [{ kind: 'card', count: 21 }])).toContain('піде 21 картка')
    expect(trashImpactText('board', [{ kind: 'card', count: 11 }])).toContain('підуть 11 карток')
    expect(trashImpactText('client', [{ kind: 'project', count: 2, detach: true }])).toBe(
      '2 проєкти лишаться без клієнта.'
    )
    expect(trashImpactText('note', [])).toBe('')
  })

  it('«Видалити назавжди?»: what goes for good; passwords and keys can’t come back', () => {
    expect(purgeImpactText('project', 'Сайт', project)).toBe(
      '«Сайт» буде видалено без можливості відновлення. Разом із проєктом назавжди зникнуть 3 доступи, 2 етапи ' +
        'оплати і 5 записів часу. Паролі й ключі відновити не вийде. 1 дошка лишиться без проєкту.'
    )
    expect(purgeImpactText('note', 'Нотатка', [])).toBe(
      '«Нотатка» буде видалено без можливості відновлення.'
    )
    expect(purgeImpactText('debt', 'Кредитка', [{ kind: 'debtEntry', count: 1 }])).toContain(
      'Разом із боргом назавжди зникне 1 запис історії.'
    )
  })

  it('«Очистити кошик?»: the records, then what goes with all of them', () => {
    expect(emptyTrashText(1, [])).toBe('1 запис буде видалено назавжди. Відновити не можна.')
    expect(
      emptyTrashText(2, [
        { kind: 'credential', count: 3 },
        { kind: 'file', count: 1 }
      ])
    ).toBe(
      '2 записи буде видалено назавжди. Відновити не можна. Разом із ними зникнуть 3 доступи і 1 файл. Паролі й ключі відновити не вийде.'
    )
  })
})
