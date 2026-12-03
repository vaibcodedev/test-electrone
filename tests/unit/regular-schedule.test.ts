/**
 * The schedule of a regular income: which days of a month expect it (monthly, weekly, every N weeks, daily, weekdays),
 * month borders, a DST change inside a week and a leap February. The suite runs in Europe/Kyiv (DST on 29 March and
 * 25 October 2026).
 */
import { describe, expect, it } from 'vitest'
import {
  isOccurrence,
  monthlyAverage,
  occurrenceDue,
  regularOccurrences,
  scheduleLabel,
  type RegularSchedule
} from '@shared/domain/finance'

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime()

const sched = (extra: Partial<RegularSchedule>): RegularSchedule => ({
  period: 'month',
  day: 1,
  weekday: 1,
  everyWeeks: 1,
  weekdaysOnly: false,
  startedAt: null,
  createdAt: at(2025, 1, 1),
  ...extra
})

const keys = (s: RegularSchedule, month: string): string[] =>
  regularOccurrences(s, month).map((o) => o.key)

describe('monthly', () => {
  it('one occurrence keyed by the month, the day clamped to the month (leap February too)', () => {
    const s = sched({ day: 31 })
    expect(regularOccurrences(s, '2026-03')).toEqual([{ key: '2026-03', dueAt: at(2026, 3, 31) }])
    expect(regularOccurrences(s, '2026-02')[0].dueAt).toBe(at(2026, 2, 28))
    expect(regularOccurrences(s, '2028-02')[0].dueAt).toBe(at(2028, 2, 29))
    expect(regularOccurrences(s, '2026-04')[0].dueAt).toBe(at(2026, 4, 30))
  })

  it('not before its start day', () => {
    const s = sched({ day: 5, startedAt: at(2026, 3, 20, 9) })
    expect(keys(s, '2026-03')).toEqual([])
    expect(keys(s, '2026-04')).toEqual(['2026-04'])
    expect(keys({ ...s, day: 20 }, '2026-03')).toEqual(['2026-03'])
  })
})

describe('weekly', () => {
  it('every Monday of March 2026: five of them, at noon even after the DST change on the 29th', () => {
    const occ = regularOccurrences(sched({ period: 'week', weekday: 1 }), '2026-03')
    expect(occ.map((o) => o.key)).toEqual([
      '2026-03-02',
      '2026-03-09',
      '2026-03-16',
      '2026-03-23',
      '2026-03-30'
    ])
    for (const o of occ) {
      expect(new Date(o.dueAt).getDay()).toBe(1)
      expect(new Date(o.dueAt).getHours()).toBe(12)
    }
  })

  it('a month has four or five of a weekday; a week across the month border belongs to the month of its day', () => {
    const fri = sched({ period: 'week', weekday: 5 })
    expect(keys(fri, '2026-02')).toEqual(['2026-02-06', '2026-02-13', '2026-02-20', '2026-02-27'])
    expect(keys(fri, '2026-10')).toHaveLength(5)
    // The week of Mon 30 March – Sun 5 April: its Friday is 3 April, an April occurrence.
    expect(keys(fri, '2026-04')[0]).toBe('2026-04-03')
  })

  it('every 2 weeks counts from the first weekday on or after the start, across months and DST', () => {
    const s = sched({ period: 'week', weekday: 5, everyWeeks: 2, startedAt: at(2026, 3, 1, 8) })
    expect(keys(s, '2026-03')).toEqual(['2026-03-06', '2026-03-20'])
    expect(keys(s, '2026-04')).toEqual(['2026-04-03', '2026-04-17'])
    // Three in a month when it starts early enough; the DST change on 25 October moves nothing.
    expect(keys(s, '2026-10')).toEqual(['2026-10-02', '2026-10-16', '2026-10-30'])
    expect(keys(s, '2026-11')).toEqual(['2026-11-13', '2026-11-27'])
    expect(keys(s, '2026-02')).toEqual([])
  })

  it('every 2 weeks with no start: phased by the creation day, earlier weeks expected too', () => {
    const s = sched({ period: 'week', weekday: 5, everyWeeks: 2, createdAt: at(2026, 3, 10, 18) })
    expect(keys(s, '2026-03')).toEqual(['2026-03-13', '2026-03-27'])
    expect(keys(s, '2026-02')).toEqual(['2026-02-13', '2026-02-27'])
  })
})

describe('daily', () => {
  it('every day: 31 in March and October (both DST months), 29 in a leap February, each at noon', () => {
    const s = sched({ period: 'day' })
    for (const [month, n] of [
      ['2026-03', 31],
      ['2026-10', 31],
      ['2028-02', 29],
      ['2026-02', 28]
    ] as const) {
      const occ = regularOccurrences(s, month)
      expect(occ).toHaveLength(n)
      expect(new Set(occ.map((o) => o.key)).size).toBe(n)
      expect(occ.every((o) => new Date(o.dueAt).getHours() === 12)).toBe(true)
    }
  })

  it('weekdays only: 22 in March 2026; from the start day', () => {
    const s = sched({ period: 'day', weekdaysOnly: true })
    const march = keys(s, '2026-03')
    expect(march).toHaveLength(22)
    expect(march).not.toContain('2026-03-01')
    expect(march).not.toContain('2026-03-07')
    expect(keys(sched({ period: 'day', startedAt: at(2026, 3, 20, 9) }), '2026-03')).toHaveLength(
      12
    )
  })
})

describe('keys', () => {
  it('a weekly or daily income is marked only for its own days; a monthly one for a month', () => {
    const mon = sched({ period: 'week', weekday: 1 })
    expect(isOccurrence(mon, '2026-03-09')).toBe(true)
    expect(isOccurrence(mon, '2026-03-10')).toBe(false)
    expect(isOccurrence(mon, '2026-03')).toBe(false)
    expect(isOccurrence(sched({ period: 'day' }), '2026-02-30')).toBe(false)
    expect(isOccurrence(sched({ day: 5 }), '2026-03')).toBe(true)
    expect(isOccurrence(sched({ day: 5 }), '2026-03-05')).toBe(false)
    expect(isOccurrence(sched({ day: 5 }), '2026-13')).toBe(false)
    expect(isOccurrence(sched({ day: 5 }), '2026-00')).toBe(false)
  })

  it('an occurrence the schedule no longer has is still placed: on its day, or on `day` of its month', () => {
    expect(occurrenceDue('2026-03-09', 5)).toBe(at(2026, 3, 9))
    expect(occurrenceDue('2026-02', 31)).toBe(at(2026, 2, 28))
  })

  it('an average month and the label', () => {
    expect(monthlyAverage(sched({}), 30000)).toBe(30000)
    expect(monthlyAverage(sched({ period: 'week' }), 1000)).toBeCloseTo(4348.21, 2)
    expect(monthlyAverage(sched({ period: 'week', everyWeeks: 2 }), 1000)).toBeCloseTo(2174.11, 2)
    expect(monthlyAverage(sched({ period: 'day', weekdaysOnly: true }), 100)).toBeCloseTo(
      2174.11,
      2
    )
    expect(scheduleLabel(sched({ period: 'week', everyWeeks: 2 }))).toBe('раз на 2 тижні')
    expect(scheduleLabel(sched({ period: 'day', weekdaysOnly: true }))).toBe('по буднях')
  })
})
