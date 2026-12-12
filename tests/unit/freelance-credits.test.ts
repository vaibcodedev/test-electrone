/** Bid credits ledger on a real database: credits sent with a proposal stay spent through the trash and after it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
