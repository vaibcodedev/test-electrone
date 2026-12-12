/**
 * Job search on a real database: stages move a vacancy forward only, an offer stays counted, a page is found by its
 * link (the extension saves it once).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openVault, type Vault } from './support/vault'
import { HOUR } from './support/jobs'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('a stage moves the vacancy forward only', () => {
  it('a test task after an interview keeps «Співбесіда»; an interview after a test moves on', async () => {
    const app = await v.api.jobs.create({ title: 'Frontend', companyName: 'Acme' })
    await v.api.jobs.addStage({
      applicationId: app.id,
      kind: 'test_task',
      at: Date.now() + 24 * HOUR
    })
    expect((await v.api.jobs.get(app.id))!.status).toBe('test')
    await v.api.jobs.addStage({
      applicationId: app.id,
      kind: 'technical',
      at: Date.now() + 48 * HOUR
    })
    expect((await v.api.jobs.get(app.id))!.status).toBe('interview')
    await v.api.jobs.addStage({
      applicationId: app.id,
      kind: 'test_task',
      at: Date.now() + 72 * HOUR
    })
    expect((await v.api.jobs.get(app.id))!.status).toBe('interview')
  })

  it('a past stage written down afterwards changes no status', async () => {
    const app = await v.api.jobs.create({ title: 'Frontend', companyName: 'Acme' })
    await v.api.jobs.addStage({
      applicationId: app.id,
      kind: 'technical',
      at: Date.now() - 48 * HOUR,
      status: 'done'
    })
    expect((await v.api.jobs.get(app.id))!.status).toBe('applied')
  })
})

describe('the job search funnel', () => {
  it('an offer refused later is still an offer; a cancelled interview is no interview', async () => {
    const offered = await v.api.jobs.create({ title: 'Senior', companyName: 'A' })
    await v.api.jobs.update({ id: offered.id, patch: { status: 'offer' } })
    await v.api.jobs.update({ id: offered.id, patch: { status: 'rejected' } })
    expect((await v.api.jobs.get(offered.id))!.offerAt).not.toBeNull()

    const cancelled = await v.api.jobs.create({ title: 'Middle', companyName: 'B' })
    const stage = await v.api.jobs.addStage({
      applicationId: cancelled.id,
      kind: 'technical',
      at: Date.now() + 24 * HOUR
    })
    await v.api.jobs.updateStage({ id: stage.id, patch: { status: 'cancelled' } })
    await v.api.jobs.update({ id: cancelled.id, patch: { status: 'rejected' } })

    const { totals, stagesByKind } = await v.api.jobs.stats()
    expect(totals).toMatchObject({ applied: 2, offer: 1, interview: 0 })
    expect(stagesByKind).toEqual([])
  })

  it('an offer set by mistake and taken back is no offer', async () => {
    const app = await v.api.jobs.create({ title: 'Senior', companyName: 'A' })
    await v.api.jobs.update({ id: app.id, patch: { status: 'offer' } })
    await v.api.jobs.update({ id: app.id, patch: { status: 'interview' } })
    expect((await v.api.jobs.get(app.id))!.offerAt).toBeNull()
    expect((await v.api.jobs.stats()).totals.offer).toBe(0)
  })
})

describe('a vacancy is found by its page', () => {
  it('the same link without tracking or «www.»; not one in the trash', async () => {
    const a = await v.api.jobs.create({ title: 'Frontend', url: 'https://www.jobs.dev/vacancy/42' })
    expect(
      (await v.api.jobs.findByUrl('https://jobs.dev/vacancy/42?utm_source=telegram'))?.id
    ).toBe(a.id)
    expect(await v.api.jobs.findByUrl('https://jobs.dev/vacancy/43')).toBeNull()
    await v.api.jobs.remove(a.id)
    expect(await v.api.jobs.findByUrl('https://jobs.dev/vacancy/42')).toBeNull()
  })
})
