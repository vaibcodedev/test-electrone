/**
 * «Вакансії» on the phone, on a real database: the newest vacancies with their stages (never the job post or the
 * cover letter), the nearest interviews on top; a vacancy and a stage added from the phone once, a change by the
 * version the phone saw; a stage changed the same way (its calendar event with it), a company card added.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import { APPLICATION_GONE, COMPANY_EXISTS } from '@main/services/phone/inbox/apply-jobs'
import { buildOp, FORMS, type FormContext } from '../../src/mobile/model/forms'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
import { recordActions } from '../../src/mobile/model/record-actions'
import { sectionView } from '../../src/mobile/model/sections'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'
import { moreHelpers, tick } from './support/phone-more'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())
const { snapshotOf, run } = moreHelpers(() => s)

const HOUR = 3_600_000
const DAY = 24 * HOUR

describe('Вакансії', () => {
  it('vacancies with their stages and company names; the job post and the letter stay home', async () => {
    const jobs = s.v.api.jobs
    const bloom = await jobs.createCompany({ name: 'Bloom' })
    const app = await jobs.create({
      title: 'Frontend',
      companyId: bloom.id,
      description: 'ТЕКСТ-ВАКАНСІЇ-ДОВГИЙ',
      coverLetter: 'МІЙ-СУПРОВІДНИЙ-ЛИСТ'
    })
    await jobs.addStage({ applicationId: app.id, kind: 'technical', at: s.clock.now + DAY })
    const snap = await snapshotOf(['jobs'])
    const data = snap.sections.jobs!
    expect(data.applications[0]).toMatchObject({ title: 'Frontend', company: 'Bloom' })
    expect(data.stages).toHaveLength(1)
    expect(data.companies).toEqual([{ id: bloom.id, name: 'Bloom' }])
    const json = JSON.stringify(snap)
    for (const leak of ['ТЕКСТ-ВАКАНСІЇ', 'МІЙ-СУПРОВІДНИЙ']) expect(json).not.toContain(leak)

    // On the phone: the interview on top, the vacancy under «Активні» with it as its next stage.
    // The phone's today is the test clock's day.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(s.clock.now)
    const view = sectionView('jobs', snap.sections)!
    expect(view.groups.map((g) => g.id)).toEqual(['upcoming', 'active'])
    expect(view.groups[0].entries[0].title).toBe('Тех. співбесіда: Frontend')
    expect(view.groups[1].entries[0].marks?.map((m) => m.text)).toEqual([
      'Співбесіда',
      expect.stringMatching(/^Тех\. співбесіда /)
    ])
    const interviews = filterSection('jobs', view, snap.sections, {
      ...NO_FILTERS,
      values: { tab: 'interviews' }
    })
    vi.useRealTimers()
    expect(interviews?.view.groups.map((g) => g.title)).toEqual(['Найближчі'])
  })

  it('a vacancy, its stage and a new status from the phone — each once', async () => {
    const op = {
      type: 'application.create',
      title: 'Backend',
      companyName: 'Acme',
      status: 'applied'
    } as const
    const id = await s.send(op)
    await s.send(op, id)
    await s.take()
    await s.take()
    const list = await s.v.api.jobs.list()
    expect(list).toHaveLength(1)
    const [app] = list
    expect(app).toMatchObject({ company: 'Acme', status: 'applied' })
    expect(app.appliedAt).not.toBeNull()

    expect(
      await run({ type: 'stage.create', applicationId: app.id, kind: 'hr', at: s.clock.now + DAY })
    ).toEqual({ state: 'applied', message: null })
    // A planned stage moves the vacancy forward and lands on the calendar, as on the computer.
    const after = await s.v.api.jobs.get(app.id)
    expect(after?.status).toBe('interview')
    expect(after?.stages[0].eventId).not.toBeNull()

    await tick()
    expect(
      await run({
        type: 'application.update',
        id: app.id,
        baseUpdatedAt: after!.updatedAt,
        status: 'offer'
      })
    ).toEqual({ state: 'applied', message: null })
    expect(
      await run({
        type: 'application.update',
        id: app.id,
        baseUpdatedAt: after!.updatedAt,
        notes: 'x'
      })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
    // A company card that is gone: refused, nothing made.
    expect(await run({ type: 'application.create', title: 'X', companyId: 'gone' })).toMatchObject({
      state: 'rejected'
    })
    expect(await s.v.api.jobs.list()).toHaveLength(1)
  })

  it('«Етап» from a vacancy: an interview at a time, a test task by its deadline', async () => {
    const app = await s.v.api.jobs.create({ title: 'QA', companyName: 'Acme' })
    const snapshot = await snapshotOf(['jobs'])
    expect(recordActions('jobs', `a-${app.id}`, snapshot).map((a) => a.label)).toEqual([
      'Етап',
      'Редагувати'
    ])
    const ctx: FormContext = { snapshot, target: app.id, now: s.clock.now }
    const spec = FORMS['stage.create']
    const test = buildOp(spec, ctx, {
      ...spec.initial(ctx),
      kind: 'test_task',
      deadlineAt: s.clock.now + 3 * DAY
    })
    expect(test).toMatchObject({ applicationId: app.id, kind: 'test_task' })
    expect(test).not.toHaveProperty('at')
    expect(await run(test)).toEqual({ state: 'applied', message: null })
  })

  it('«Редагувати» a stage: by the version the phone saw, its calendar event moved with it', async () => {
    const app = await s.v.api.jobs.create({ title: 'Frontend', companyName: 'Bloom' })
    const st = await s.v.api.jobs.addStage({
      applicationId: app.id,
      kind: 'technical',
      at: s.clock.now + DAY
    })
    const snapshot = await snapshotOf(['jobs'])
    expect(recordActions('jobs', `s-${st.id}`, snapshot).map((a) => a.label)).toEqual([
      'Редагувати'
    ])
    const spec = FORMS['stage.update']
    const ctx: FormContext = { snapshot, target: st.id, now: s.clock.now }
    expect(spec.subtitle?.(ctx)).toBe('Frontend · Bloom')
    const moved = s.clock.now + 2 * DAY
    const op = buildOp(spec, ctx, { ...spec.initial(ctx), at: moved, status: 'passed' })
    expect(op).toEqual({
      type: 'stage.update',
      id: st.id,
      baseUpdatedAt: st.updatedAt,
      applicationId: app.id,
      at: moved,
      status: 'passed'
    })
    expect(await run(op)).toEqual({ state: 'applied', message: null })
    const after = (await s.v.api.jobs.get(app.id))!.stages[0]
    expect(after).toMatchObject({ at: moved, status: 'passed' })
    expect((await s.v.api.events.get(after.eventId!))?.startAt).toBe(moved)
    // The same version again: changed since — refused; a vacancy that is gone — refused.
    expect(await run({ ...op, notes: 'x' } as typeof op)).toEqual({
      state: 'rejected',
      message: EDITED_LATER
    })
    expect(await run({ ...op, applicationId: 'gone' } as typeof op)).toEqual({
      state: 'rejected',
      message: APPLICATION_GONE
    })
  })

  it('«Компанія»: a card made once; one of the same name — that one, said so', async () => {
    const spec = FORMS['company.create']
    const snapshot = await snapshotOf(['jobs'])
    const ctx: FormContext = { snapshot, now: s.clock.now }
    const op = buildOp(spec, ctx, {
      ...spec.initial(ctx),
      name: 'Bloom',
      website: 'https://bloom.example',
      size: '11–50'
    })
    expect(op).toMatchObject({ type: 'company.create', name: 'Bloom', size: '11–50' })
    expect(await run(op)).toEqual({ state: 'applied', message: null })
    expect(await run({ ...op, name: 'bloom' } as typeof op)).toEqual({
      state: 'applied',
      message: COMPANY_EXISTS
    })
    const all = await s.v.api.jobs.companies()
    expect(all.map((c) => [c.name, c.website, c.size])).toEqual([
      ['Bloom', 'https://bloom.example', '11–50']
    ])
    // The next copy offers it in the vacancy form.
    const next = await snapshotOf(['jobs'])
    expect(next.sections.jobs?.companies).toEqual([{ id: all[0].id, name: 'Bloom' }])
  })
})
