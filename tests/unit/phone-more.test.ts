/**
 * The sections the phone got later (Проблеми, Календар, Дошки, Вакансії, Фриланс) on a real database: what the snapshot
 * carries and what it never does, adding and changing from the phone through the modules (once, the version the phone
 * saw), and how the phone shows it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PHONE_SECTIONS,
  type PhoneSection,
  type PhoneSnapshot
} from '@shared/domain/phone/snapshot'
import type { PhoneOpInput } from '@shared/domain/phone/ops'
import type { PhoneSources } from '@main/services/phone/sources'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import { buildOp, FORMS, type FormContext } from '../../src/mobile/model/forms'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
import { sectionView } from '../../src/mobile/model/sections'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

async function snapshotOf(
  sections: readonly PhoneSection[] = PHONE_SECTIONS
): Promise<PhoneSnapshot> {
  return buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    sections,
    s.clock.now,
    't',
    { key: s.key, sections: [...sections], platforms: [], edits: true }
  )
}

/** Sends and takes; the ledger row's state and message. */
async function run(
  op: PhoneOpInput,
  id?: string
): Promise<{ state?: string; message?: string | null }> {
  const sent = await s.send(op, id)
  await s.take()
  const row = s.ledger.get(sent)
  return { state: row?.state, message: row?.message }
}

const count = (table: string): number =>
  (s.v.db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n

/** A later write gets a later `updatedAt`. */
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 5))

describe('Проблеми', () => {
  it('carries the problem and its solution, never its local project; the trash stays home', async () => {
    const api = s.knowledge.problemsApi()
    const dev = await s.v.api.devProjects.create({ name: 'Секретний-сервер', path: s.v.dir })
    await api.create({
      title: 'Hover на телефоні',
      solution: '`@media (hover: hover)`',
      context: 'iOS Safari',
      resolved: true,
      projectId: dev.id
    })
    const gone = await api.create({ title: 'Стара проблема' })
    await api.remove(gone.id)
    const snap = await snapshotOf(['problems'])
    const json = JSON.stringify(snap)
    expect(snap.sections.problems).toHaveLength(1)
    expect(snap.sections.problems?.[0]).toMatchObject({
      title: 'Hover на телефоні',
      context: 'iOS Safari',
      resolved: true
    })
    for (const leak of [dev.id, 'Секретний-сервер', 'projectId', 'Стара проблема'])
      expect(json).not.toContain(leak)
  })

  it('written down on the phone once; changed by the version it saw', async () => {
    const op: PhoneOpInput = { type: 'problem.create', title: 'Порт зайнятий', solution: 'kill' }
    const id = await s.send(op)
    await s.send(op, id)
    await s.take()
    await s.take()
    expect(count('problems')).toBe(1)
    const [made] = await s.knowledge.problemsApi().list()
    expect(made).toMatchObject({ title: 'Порт зайнятий', solution: 'kill', resolved: true })

    await tick()
    expect(
      await run({
        type: 'problem.update',
        id: made.id,
        baseUpdatedAt: made.updatedAt,
        cause: 'Другий Vault'
      })
    ).toEqual({ state: 'applied', message: null })
    // The phone still has the first version: refused, nothing overwritten.
    expect(
      await run({ type: 'problem.update', id: made.id, baseUpdatedAt: made.updatedAt, title: 'x' })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
    expect(await s.knowledge.problemsApi().get(made.id)).toMatchObject({
      title: 'Порт зайнятий',
      cause: 'Другий Vault'
    })
  })

  it('the quick form: a written solution makes it solved; the filter of the page', async () => {
    const api = s.knowledge.problemsApi()
    await api.create({ title: 'Відкрита', resolved: false })
    await api.create({ title: 'Вирішена', solution: 'так', resolved: true })
    const snapshot = await snapshotOf()
    const ctx: FormContext = { snapshot, now: s.clock.now }
    const spec = FORMS['problem.create']
    const draft = spec.derive!('solution', { ...spec.initial(ctx), title: 'Н', solution: 'к' }, ctx)
    expect(buildOp(spec, ctx, draft)).toMatchObject({ resolved: true, solution: 'к' })

    const full = sectionView('problems', snapshot.sections)!
    expect(full.count).toBe(2)
    const open = filterSection('problems', full, snapshot.sections, {
      ...NO_FILTERS,
      values: { state: 'open' }
    })
    expect(open?.view.groups.flatMap((g) => g.entries.map((e) => e.title))).toEqual(['Відкрита'])
  })
})
