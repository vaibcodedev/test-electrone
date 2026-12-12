/**
 * «Підсумки тижня» of a week opened after it ended: «Висить» says the date it stands for, «Наступного тижня»
 * shows nothing that has already passed (when built and when a frozen week is read again).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeeklyReviewService } from '@main/services/weekly-review-service'
import type { WeekSnapshot } from '@shared/domain/review'
import type { CalendarItem } from '@shared/domain/calendar'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const local = (y: number, m: number, d: number, h = 0): number => new Date(y, m - 1, d, h).getTime()

/** Only the parts this test is about: numbers, money and time are not. */
class Review extends WeeklyReviewService {
  protected override async numbers(): Promise<Record<string, number>> {
    return {}
  }
  protected override money(): WeekSnapshot['money'] {
    return { net: {}, expenses: {}, profit: {} }
  }
  protected override timeBy(): [] {
    return []
  }
}

let v: Vault
let feedAsked: [number, number][]
beforeEach(() => {
  v = openVault()
  feedAsked = []
})
afterEach(() => {
  vi.useRealTimers()
  v.close()
})

function review(items: CalendarItem[]): Review {
  return new Review(v.db, {
    registry: v.registry,
    boards: v.boards,
    freelance: { proposalsApi: () => ({ stale: async () => [] }) },
    jobs: { api: () => ({ followUps: async () => [] }) },
    finance: { subscriptionMonth: () => [] },
    calendar: {
      feed: (from: number, to: number) => {
        feedAsked.push([from, to])
        return items.filter((i) => i.startAt >= from && i.startAt <= to)
      }
    }
  } as never)
}

const event = (title: string, startAt: number): CalendarItem =>
  ({
    key: title,
    source: 'event',
    ref: { type: 'event', id: title },
    title,
    startAt,
    endAt: null,
    allDay: false,
    color: null,
    done: false
  }) as CalendarItem

describe('a past week', () => {
  it('is dated and shows only what is still ahead', async () => {
    // Week of 2026-11-30 … 12-06, opened on Wednesday 2026-12-09.
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 12, 9, 12) })
    const r = review([
      event('Минула', local(2026, 12, 8, 10)),
      event('Попереду', local(2026, 12, 11, 10))
    ])
    const { snapshot } = await r.get('2026-11-30')
    expect(snapshot.asOf).toBe(local(2026, 12, 9, 12))
    expect(feedAsked[0][0]).toBe(local(2026, 12, 9))
    expect(snapshot.upcoming.map((u) => u.title)).toEqual(['Попереду'])

    // Read again on Saturday: the frozen «next week» has passed meanwhile.
    vi.setSystemTime(local(2026, 12, 12, 9))
    expect((await r.get('2026-11-30')).snapshot.upcoming).toEqual([])
  })

  it('the current week is not dated', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: local(2026, 12, 9, 12) })
    const { snapshot } = await review([]).get()
    expect(snapshot.asOf).toBeUndefined()
  })
})
