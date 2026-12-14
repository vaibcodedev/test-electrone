/**
 * Reminders and deadlines: an all-day event is announced in the morning of its day, the weekly review reminder
 * still comes after Vault was closed at its hour, archived boards leave the calendar, reminders and the home
 * page, and the home tile lists the longest-missed deadlines with the total count.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReminderService, remindBase } from '@main/services/reminder-service'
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

function reminders(config: Partial<ConfigStore['settings']> = {}): {
  svc: ReminderService
  cfg: { lastWeeklyReview: string | null }
} {
  const cfg = {
    settings: {
      weeklyReviewDay: 0,
      weeklyReviewTime: null,
      financeReminderTime: null,
      jobReminderTime: null,
      ...config
    },
    lastCardNudge: null,
    lastWeeklyReview: null as string | null,
    lastJobNudge: null,
    lastFinanceNudge: null
  }
  const svc = new ReminderService(
    v.db,
    v.calendar,
    v.boards,
    () => undefined,
    '',
    v.jobs,
    cfg as unknown as ConfigStore,
    { remindersDue: () => ({ debts: 0, plans: 0 }) }
  )
  return { svc, cfg }
}

describe('all-day event reminders', () => {
  it('count back from 09:00 of the event day', () => {
    const day = local(2026, 3, 29) // a DST night in Europe
    expect(remindBase(day, true)).toBe(local(2026, 3, 29, 9))
    expect(remindBase(local(2026, 3, 29, 14, 30), false)).toBe(local(2026, 3, 29, 14, 30))
  })

  it('«У момент початку» comes in the morning of the day, not at midnight or the evening before', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 9, 23, 50) })
    await v.api.events.create({
      title: 'День народження',
      startAt: local(2026, 5, 10),
      allDay: true,
      remindMinutes: 0
    })
    const { svc } = reminders()
    svc.tick()
    vi.setSystemTime(local(2026, 5, 10, 0, 5))
    svc.tick()
    expect(sent).toEqual([])
    vi.setSystemTime(local(2026, 5, 10, 9, 1))
    svc.tick()
    expect(sent.map((n) => n.title)).toEqual(['День народження'])
  })
})

describe('weekly review reminder', () => {
  it('comes on the next start after its hour when Vault was closed then, once a week', () => {
    // Sunday 18:00 is the review (weeks start on Monday): Vault is not running at 18:00 and opens at 21:00.
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 9, 12) }) // Saturday
    const { svc, cfg } = reminders({ weeklyReviewDay: 0, weeklyReviewTime: '18:00' })
    svc.tick()
    expect(sent).toEqual([])
    vi.setSystemTime(local(2026, 5, 10, 21)) // Sunday evening, past the hour
    svc.tick()
    expect(sent.map((n) => n.title)).toEqual(['Підсумки тижня готові'])
    svc.tick()
    expect(sent).toHaveLength(1)
    expect(cfg.lastWeeklyReview).not.toBeNull()
  })

  it('a Friday review missed on Friday still comes on Saturday of the same week', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 9, 10) }) // Saturday
    const { svc } = reminders({ weeklyReviewDay: 5, weeklyReviewTime: '18:00' })
    svc.tick()
    expect(sent.map((n) => n.title)).toEqual(['Підсумки тижня готові'])
  })
})

describe('archived boards', () => {
  it('leave the deadline feed, but their own board still lists them', async () => {
    const board = await v.api.boards.create({ title: 'Стара' })
    const col = v.boards.columns(board.id)[0]
    const dueAt = local(2026, 5, 10, 12)
    const card = await v.api.cards.create({
      boardId: board.id,
      columnId: col.id,
      title: 'Т',
      dueAt
    })
    const range = { from: dueAt - 1, to: dueAt + 1 }
    expect(v.boards.due(range).map((c) => c.id)).toEqual([card.id])
    await v.api.boards.update({ id: board.id, patch: { archived: true } })
    expect(v.boards.due(range)).toEqual([])
    expect(v.boards.calendarFeed(range.from, range.to)).toEqual([])
    expect(v.boards.due({ ...range, boardId: board.id }).map((c) => c.id)).toEqual([card.id])
  })
})

describe('home «Прострочено»', () => {
  it('keeps the 20 longest-missed deadlines and counts them all', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 5, 10, 12) })
    const board = await v.api.boards.create({ title: 'Дошка' })
    const col = v.boards.columns(board.id).find((c) => !c.isDone)!
    for (let i = 0; i < 25; i++) {
      await v.api.cards.create({
        boardId: board.id,
        columnId: col.id,
        title: `К${i}`,
        dueAt: local(2026, 4, 1 + i, 10)
      })
    }
    const dashboard = new DashboardService(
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
    const { today } = dashboard.get()
    expect(today.overdueTotal).toBe(25)
    expect(today.overdue).toHaveLength(20)
    expect(today.overdue[0].title).toBe('К0')
    expect(today.overdue[19].title).toBe('К19')
  })
})
