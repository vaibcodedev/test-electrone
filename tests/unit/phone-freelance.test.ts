/**
 * «Фриланс» on the phone, on a real database: proposals with their platforms, red flags, goals with their progress and
 * the portfolio by name (never a cover); a proposal and a red flag added from the phone once, a proposal's status
 * changed by the version the phone saw; a goal added from the phone.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLATFORM_GONE } from '@main/services/phone/inbox/apply-records'
import { EDITED_LATER } from '@main/services/phone/inbox/edit-guard'
import { buildOp, FORMS, type Draft, type FormContext } from '../../src/mobile/model/forms'
import { GOAL_RATE_ERROR, GOAL_TARGET_ERROR, phoneOpSchema } from '@shared/domain/phone'
import { filterSection, NO_FILTERS } from '../../src/mobile/model/filters'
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

describe('Фриланс', () => {
  it('proposals with their platform’s currency, flags, goals and cases — text only', async () => {
    const upwork = await s.v.api.platforms.create({ name: 'Upwork', currency: 'USD' })
    await s.v.api.proposals.create({
      platformId: upwork.id,
      jobTitle: 'Shopify store',
      bidAmount: 300,
      status: 'replied'
    })
    await s.v.api.proposals.create({ platformId: upwork.id, jobTitle: 'Old', status: 'declined' })
    const api = s.api as unknown as {
      redflags: { create: (x: object) => Promise<unknown> }
      goals: { create: (x: object) => Promise<unknown> }
      cases: { create: (x: object) => Promise<unknown> }
    }
    await api.redflags.create({ title: 'Поза платформою', severity: 3 })
    await api.goals.create({ metric: 'proposals', target: 10, period: 'week' })
    await api.cases.create({
      title: 'Магазин квітів',
      whatDone: 'ДОВГИЙ-ОПИС-КЕЙСУ',
      stack: 'Next.js'
    })
    const snap = await snapshotOf(['proposals', 'redflags', 'goals', 'portfolio'])
    expect(snap.sections.proposals?.platforms).toEqual([
      { id: upwork.id, name: 'Upwork', color: null, currency: 'USD' }
    ])
    expect(snap.sections.redflags?.[0]).toMatchObject({ title: 'Поза платформою', severity: 3 })
    expect(snap.sections.goals?.[0]).toMatchObject({ metric: 'proposals', target: 10, current: 2 })
    expect(snap.sections.portfolio?.[0]).toMatchObject({
      title: 'Магазин квітів',
      stack: 'Next.js'
    })
    expect(JSON.stringify(snap)).not.toContain('ДОВГИЙ-ОПИС-КЕЙСУ')

    const view = sectionView('proposals', snap.sections)!
    expect(view.groups.map((g) => [g.id, g.entries.map((e) => e.title)])).toEqual([
      ['active', ['Shopify store']],
      ['closed', ['Old']]
    ])
    expect(view.groups[0].entries[0].hint).toContain('300')
    const replied = filterSection('proposals', view, snap.sections, {
      ...NO_FILTERS,
      values: { status: 'replied' }
    })
    expect(replied?.view.count).toBe(1)
  })

  it('a proposal and a red flag from the phone — once; a status by the version seen', async () => {
    const upwork = await s.v.api.platforms.create({ name: 'Upwork' })
    const op = {
      type: 'proposal.create',
      platformId: upwork.id,
      jobTitle: 'Landing',
      bidAmount: 200,
      coverLetter: 'Hi!'
    } as const
    const id = await s.send(op)
    await s.send(op, id)
    await s.take()
    await s.take()
    const list = await s.v.api.proposals.list()
    expect(list).toHaveLength(1)
    const [made] = list
    // «Надіслано» stamps the day, as on the computer.
    expect(made).toMatchObject({ status: 'sent', coverLetter: 'Hi!' })
    expect(made.sentAt).not.toBeNull()
    await tick()
    expect(
      await run({
        type: 'proposal.update',
        id: made.id,
        baseUpdatedAt: made.updatedAt,
        status: 'interview'
      })
    ).toEqual({ state: 'applied', message: null })
    expect((await s.v.api.proposals.get(made.id))?.repliedAt).not.toBeNull()
    expect(
      await run({ type: 'proposal.update', id: made.id, baseUpdatedAt: made.updatedAt, notes: 'x' })
    ).toEqual({ state: 'rejected', message: EDITED_LATER })
    expect(await run({ type: 'proposal.create', platformId: 'gone', jobTitle: 'X' })).toEqual({
      state: 'rejected',
      message: PLATFORM_GONE
    })
    expect(
      await run({ type: 'redflag.create', title: 'Тестове завдання безкоштовно', severity: 2 })
    ).toEqual({ state: 'applied', message: null })
  })

  it('the portfolio is only read: no «Додати» there; goals take a new one', async () => {
    const snapshot = await snapshotOf(['goals', 'portfolio', 'proposals'])
    const ctx: FormContext = { snapshot, now: s.clock.now }
    const { SECTION_FORMS } = await import('../../src/mobile/model/forms')
    expect(SECTION_FORMS.goals).toEqual(['goal.create'])
    expect(SECTION_FORMS.portfolio).toEqual([])
    // No platform yet: a proposal can't be written.
    expect(FORMS['proposal.create'].unavailable?.(ctx)).toMatch(/Платформ поки немає/)
  })

  it('«Нова ціль»: as the desktop dialog — a target above zero, a share up to 100%, the platform’s currency', async () => {
    const fh = await s.v.api.platforms.create({ name: 'Freelancehunt', currency: 'UAH' })
    const snapshot = await snapshotOf(['goals', 'proposals'])
    const spec = FORMS['goal.create']
    const ctx: FormContext = { snapshot, now: s.clock.now }
    let draft: Draft = {
      ...spec.initial(ctx),
      metric: 'net_income',
      target: 20_000,
      platformId: fh.id
    }
    draft = spec.derive!('platformId', draft, ctx)
    const op = buildOp(spec, ctx, draft)
    expect(op).toMatchObject({ type: 'goal.create', platformId: fh.id, currency: 'UAH' })
    expect(await run(op)).toEqual({ state: 'applied', message: null })
    const next = await snapshotOf(['goals'])
    expect(next.sections.goals?.[0]).toMatchObject({
      metric: 'net_income',
      target: 20_000,
      currency: 'UAH',
      platformName: 'Freelancehunt'
    })
    const issues = (o: object): string[] =>
      phoneOpSchema.safeParse(o).error?.issues.map((i) => i.message) ?? []
    expect(issues({ ...op, target: 0 })).toEqual([GOAL_TARGET_ERROR])
    expect(issues({ ...op, metric: 'reply_rate', target: 150 })).toEqual([GOAL_RATE_ERROR])
    expect(await run({ ...op, platformId: 'gone' } as typeof op)).toEqual({
      state: 'rejected',
      message: PLATFORM_GONE
    })
  })
})
