/**
 * Time timed on the phone: a time record of the project or the run, rounded as on the computer; never twice (the same
 * item, a second «Стоп» of the same start, the computer's timer on the same record); limits of the schema.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ALREADY_RECORDED,
  CLOCK_AHEAD,
  NOT_A_RUN,
  PARTLY_RECORDED,
  PROJECT_GONE
} from '@main/services/phone/inbox/apply-time'
import { phoneOpSchema } from '@shared/domain/phone/ops'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const MIN = 60_000

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

async function take(op: Parameters<InboxSetup['send']>[0], id?: string): Promise<string> {
  const itemId = await s.send(op, id)
  await s.take()
  return itemId
}

describe('time from the phone', () => {
  it('a project gets a time record rounded like the computer’s; the same stretch again is refused', async () => {
    const project = await s.v.api.projects.create({ title: 'Сайт' })
    const end = s.clock.now - MIN
    const startedAt = end - 65 * MIN - 29_000
    const first = await take({ type: 'project.time', id: project.id, startedAt, endedAt: end })
    expect(s.ledger.get(first)?.state).toBe('applied')
    const records = await s.v.api.timer.list({ type: 'project', id: project.id })
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({ startedAt, endedAt: end, minutes: 65, billable: true })
    // The same item again: the ledger's answer, nothing new.
    await take({ type: 'project.time', id: project.id, startedAt, endedAt: end }, first)
    // A second «Стоп» of the same start (a new item): refused, not counted twice.
    const again = await take({
      type: 'project.time',
      id: project.id,
      startedAt,
      endedAt: end + 30_000
    })
    expect(s.ledger.get(again)).toMatchObject({ state: 'rejected', message: ALREADY_RECORDED })
    expect(await s.v.api.timer.list({ type: 'project', id: project.id })).toHaveLength(1)
  })

  it('a stretch the computer covered only in part is refused as such, nothing recorded', async () => {
    const project = await s.v.api.projects.create({ title: 'Сайт' })
    const end = s.clock.now - MIN
    // The computer's timer ran 10:00–11:00, the phone's 10:30–12:00.
    const computer = { startedAt: end - 120 * MIN, endedAt: end - 60 * MIN }
    await s.v.api.timer.create({ type: 'project', id: project.id, ...computer, billable: true })
    const phone = await take({
      type: 'project.time',
      id: project.id,
      startedAt: end - 90 * MIN,
      endedAt: end
    })
    expect(s.ledger.get(phone)).toMatchObject({ state: 'rejected', message: PARTLY_RECORDED })
    expect(await s.v.api.timer.list({ type: 'project', id: project.id })).toHaveLength(1)
  })

  it('a checklist run only; a gone project, a clock far ahead are refused', async () => {
    const run = await s.v.api.checklists.create({ title: 'Реліз', kind: 'run' })
    const tpl = await s.v.api.checklists.create({ title: 'Шаблон' })
    const stretch = { startedAt: s.clock.now - 30 * MIN, endedAt: s.clock.now }
    const ok = await take({ type: 'checklist.time', id: run.id, ...stretch })
    expect(s.ledger.get(ok)?.state).toBe('applied')
    expect((await s.v.api.timer.summary({ type: 'checklist', id: run.id })).totalMinutes).toBe(30)
    const template = await take({ type: 'checklist.time', id: tpl.id, ...stretch })
    expect(s.ledger.get(template)).toMatchObject({ state: 'rejected', message: NOT_A_RUN })
    const project = await s.v.api.projects.create({ title: 'Видалений' })
    await s.v.api.projects.remove(project.id)
    const gone = await take({ type: 'project.time', id: project.id, ...stretch })
    expect(s.ledger.get(gone)).toMatchObject({ state: 'rejected', message: PROJECT_GONE })
    const live = await s.v.api.projects.create({ title: 'Живий' })
    const ahead = await take({
      type: 'project.time',
      id: live.id,
      startedAt: s.clock.now,
      endedAt: s.clock.now + 60 * MIN
    })
    expect(s.ledger.get(ahead)).toMatchObject({ state: 'rejected', message: CLOCK_AHEAD })
  })

  it('the schema takes a minute to a day', () => {
    const op = (ms: number): boolean =>
      phoneOpSchema.safeParse({ type: 'project.time', id: 'p', startedAt: 0, endedAt: ms }).success
    expect(op(59_000)).toBe(false)
    expect(op(MIN)).toBe(true)
    expect(op(24 * 60 * MIN)).toBe(true)
    expect(op(24 * 60 * MIN + 1)).toBe(false)
  })
})
