/**
 * Freelance on a real database: credits sent with a proposal stay spent through the trash and after it; a status set
 * by mistake leaves no reply or contract behind; goals count replies and contracts in the period they came.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FreelanceModule } from '@main/domains/freelance'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('credits spent on a proposal', () => {
  it('stay spent when it goes to the trash and when it is deleted for good', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork' })
    await v.api.credits.add({
      platformId: platform.id,
      kind: 'purchase',
      amount: 100,
      at: Date.now()
    })
    const p = await v.api.proposals.create({
      platformId: platform.id,
      jobTitle: 'Лендинг',
      credits: 16,
      boostCredits: 4
    })
    const balance = async (): Promise<number> =>
      (await v.api.credits.summary({ platformId: platform.id })).balance
    expect(await balance()).toBe(80)
    await v.api.proposals.remove(p.id)
    expect(await balance()).toBe(80)
    v.trash.purge({ type: 'proposal', id: p.id })
    expect(await balance()).toBe(80)
    // A draft never spent anything: deleting it changes nothing.
    const draft = await v.api.proposals.create({
      platformId: platform.id,
      jobTitle: 'Чернетка',
      status: 'draft',
      credits: 10
    })
    await v.api.proposals.remove(draft.id)
    v.trash.purge({ type: 'proposal', id: draft.id })
    expect(await balance()).toBe(80)
  })
})

describe('a proposal status set by mistake', () => {
  it('going back clears the reply and the contract; a refusal keeps the reply', async () => {
    const platform = await v.api.platforms.create({ name: 'Upwork' })
    const p = await v.api.proposals.create({ platformId: platform.id, jobTitle: 'Лендинг' })
    await v.api.proposals.update({ id: p.id, patch: { status: 'hired' } })
    let row = (await v.api.proposals.get(p.id))!
    expect(row.repliedAt).not.toBeNull()
    expect(row.hiredAt).not.toBeNull()
    await v.api.proposals.update({ id: p.id, patch: { status: 'interview' } })
    row = (await v.api.proposals.get(p.id))!
    expect(row.hiredAt).toBeNull()
    expect(row.repliedAt).not.toBeNull()
    await v.api.proposals.update({ id: p.id, patch: { status: 'sent' } })
    expect((await v.api.proposals.get(p.id))!.repliedAt).toBeNull()
    expect((await new FreelanceModule(v.m, v.crm).freelanceApi().stats({})).totals).toMatchObject({
      replied: 0,
      hired: 0
    })
    await v.api.proposals.update({ id: p.id, patch: { status: 'replied' } })
    await v.api.proposals.update({ id: p.id, patch: { status: 'declined' } })
    expect((await v.api.proposals.get(p.id))!.repliedAt).not.toBeNull()
  })
})

describe('goals «Відповіді» and «Контракти»', () => {
  it('count what came this period, whenever the proposal was sent', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 10, 20, 12))
      const platform = await v.api.platforms.create({ name: 'Upwork' })
      const p = await v.api.proposals.create({ platformId: platform.id, jobTitle: 'Лендинг' })
      // Sent last month, answered and hired this month.
      vi.setSystemTime(new Date(2026, 11, 3, 12))
      await v.api.proposals.update({ id: p.id, patch: { status: 'hired' } })
      const goals = new FreelanceModule(v.m, v.crm).goalsApi()
      await goals.create({ metric: 'replies', period: 'month', target: 5 })
      await goals.create({ metric: 'contracts', period: 'month', target: 1 })
      const list = await goals.progress()
      expect(list.map((g) => [g.metric, g.current])).toEqual([
        ['replies', 1],
        ['contracts', 1]
      ])
    } finally {
      vi.useRealTimers()
    }
  })
})
