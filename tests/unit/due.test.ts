import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasTime, isOverdue } from '../../src/shared/due'
import { openVault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const at = (day: number, hour = 0, minute = 0): number =>
  new Date(2026, 10, day, hour, minute).getTime()

describe('прострочений дедлайн', () => {
  const now = at(10, 18, 0)

  it('дедлайн опівночі — лише дата, будь-який інший — момент', () => {
    expect(hasTime(at(10))).toBe(false)
    expect(hasTime(at(10, 0, 1))).toBe(true)
  })

  it('з часом — прострочений, щойно час минув', () => {
    expect(isOverdue(at(10, 17, 35), false, now)).toBe(true)
    expect(isOverdue(at(10, 18, 0), false, now)).toBe(false)
    expect(isOverdue(at(10, 19, 0), false, now)).toBe(false)
  })

  it('лише дата — прострочений, коли день закінчився', () => {
    expect(isOverdue(at(10), false, now)).toBe(false)
    expect(isOverdue(at(10), false, at(10, 23, 59))).toBe(false)
    expect(isOverdue(at(10), false, at(11))).toBe(true)
    expect(isOverdue(at(9), false, now)).toBe(true)
  })

  it('виконана картка й картка без дедлайну не прострочені', () => {
    expect(isOverdue(at(9), true, now)).toBe(false)
    expect(isOverdue(null, false, now)).toBe(false)
  })
})

describe('лічильник прострочених на плитці дошки', () => {
  afterEach(() => vi.useRealTimers())

  it('картка «сьогодні 17:35» о 18:00 прострочена, картка лише з датою — ні', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: at(10, 18, 0) })
    const v = openVault()
    const board = await v.api.boards.create({ title: 'Дедлайни' })
    const [column] = (await v.api.boards.details(board.id))!.columns
    for (const dueAt of [at(10, 17, 35), at(10), at(10, 19, 0)])
      await v.api.cards.create({ boardId: board.id, columnId: column.id, title: 'Картка', dueAt })
    expect((await v.api.boards.list({})).find((b) => b.id === board.id)?.overdueCount).toBe(1)
    v.close()
  })
})
