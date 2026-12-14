/** A retainer paused more than once: every pause adds its days, the months go on from where they stopped. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const day = (month: number, d: number): number => new Date(2026, month, d, 12).getTime()

let v: Vault
beforeEach(() => {
  v = openVault()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(0, 10))
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

const setStatus = async (id: string, status: 'active' | 'paused', ts: number): Promise<void> => {
  vi.setSystemTime(ts)
  await v.api.projects.update({ id, patch: { status } })
}
const months = async (id: string, ts: number): Promise<number> => {
  vi.setSystemTime(ts)
  return (await v.api.projects.get(id))!.retainerMonths
}

async function twice(): Promise<string> {
  const p = await v.api.projects.create({
    title: 'Підтримка',
    billing: 'retainer',
    fixedPrice: 500,
    currency: 'USD',
    startAt: day(0, 5)
  })
  await setStatus(p.id, 'paused', day(2, 10)) // 3 months billed
  await setStatus(p.id, 'active', day(5, 10)) // 92 paused days
  await setStatus(p.id, 'paused', day(6, 20))
  await setStatus(p.id, 'active', day(7, 20)) // 31 more
  return p.id
}

describe('two pauses', () => {
  it('their days add up', async () => {
    const id = await twice()
    const p = (await v.api.projects.get(id))!
    expect(p.pausedDays).toBe(92 + 31)
    expect(p.pausedAt).toBeNull()
  })

  it('the months go on after both, not caught up', async () => {
    const id = await twice()
    expect(await months(id, day(7, 31))).toBe(4)
    expect(await months(id, day(8, 3))).toBe(4)
    expect(await months(id, day(8, 8))).toBe(5)
  })

  it('a pause in the middle of a month bills nothing until the return', async () => {
    const id = await twice()
    await setStatus(id, 'paused', day(9, 1))
    const before = await months(id, day(9, 2))
    expect(await months(id, day(11, 20))).toBe(before)
  })
})
