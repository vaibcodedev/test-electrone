/**
 * An archived board is put aside: its card deadlines give no reminder, no «Прострочено» on home and no weekly
 * review lines; unarchiving brings them back. A card in the «Готово» column is never a deadline.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReminderService } from '@main/services/reminder-service'
import { DashboardService } from '@main/services/dashboard-service'
import type { ConfigStore } from '@main/core/config-store'
import { openVault, type Vault } from './support/vault'

const sent: { title: string; body: string }[] = []
vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)
vi.mock('@main/core/notify', () => ({
  showNotification: (n: { title: string; body: string }) => void sent.push(n)
}))

let v: Vault
beforeEach(() => {
  sent.length = 0
  v = openVault()
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

const local = (y: number, m: number, d: number, h = 0, min = 0): number =>
  new Date(y, m - 1, d, h, min).getTime()

function reminders(): ReminderService {
  const cfg = {
    settings: {
      weeklyReviewDay: 0,
      weeklyReviewTime: null,
      financeReminderTime: null,
      jobReminderTime: null
    },
    lastCardNudge: null,
    lastWeeklyReview: null,
    lastJobNudge: null,
    lastFinanceNudge: null
  }
  return new ReminderService(
    v.db,
    v.calendar,
    v.boards,
    () => undefined,
    '',
    v.jobs,
    cfg as unknown as ConfigStore,
    { remindersDue: () => ({ debts: 0, plans: 0 }) }
  )
}

function dashboard(): DashboardService {
  return new DashboardService(
    v.db,
    v.registry,
    { list: () => [] } as never,
    {
      boards: v.boards,
      calendar: v.calendar,
      timer: { running: () => null, minutesInRange: () => 0 },
      english: { dueCount: () => 0, wordOfDay: () => null },
      ideas: { repo: { listWhere: () => [] } },
      knowledge: { bookmarkLinks: { readingNow: () => [] } },
      checklists: { doneSince: () => [] },
      trash: { count: () => 0 }
    } as never
  )
}

async function boardWithCard(dueAt: number): Promise<string> {
  const board = await v.api.boards.create({ title: 'Дошка' })
  const col = v.boards.columns(board.id).find((c) => !c.isDone)!
  await v.api.cards.create({ boardId: board.id, columnId: col.id, title: 'Задача', dueAt })
  return board.id
}

const archive = (id: string, archived: boolean): Promise<unknown> =>
  v.api.boards.update({ id, patch: { archived } })

describe('card deadline reminder', () => {
  it('comes for a live board', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 10, 9, 50) })
    await boardWithCard(local(2026, 5, 10, 10))
    const svc = reminders()
    svc.tick()
    vi.setSystemTime(local(2026, 5, 10, 10, 1))
    svc.tick()
    expect(sent.map((n) => n.title)).toEqual(['Дедлайн: Задача'])
  })

  it('does not come for an archived board', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 10, 9, 50) })
    const id = await boardWithCard(local(2026, 5, 10, 10))
    await archive(id, true)
    const svc = reminders()
    svc.tick()
    vi.setSystemTime(local(2026, 5, 10, 10, 1))
    svc.tick()
    expect(sent).toEqual([])
  })
})

describe('home «Прострочено»', () => {
  it('leaves an archived board out and takes it back when unarchived', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 10, 12) })
    const id = await boardWithCard(local(2026, 5, 1, 10))
    expect(dashboard().get().today.overdueTotal).toBe(1)
    await archive(id, true)
    expect(dashboard().get().today.overdueTotal).toBe(0)
    await archive(id, false)
    expect(dashboard().get().today.overdueTotal).toBe(1)
  })

  it('does not count a card in the «Готово» column', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 10, 12) })
    const board = await v.api.boards.create({ title: 'Дошка' })
    const done = v.boards.columns(board.id).find((c) => c.isDone)!
    await v.api.cards.create({
      boardId: board.id,
      columnId: done.id,
      title: 'Зроблено',
      dueAt: local(2026, 5, 1, 10)
    })
    expect(dashboard().get().today.overdueTotal).toBe(0)
  })
})
