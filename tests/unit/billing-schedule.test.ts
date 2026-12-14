/**
 * When a regular payment is due (`nextBillingAt`, `billingDayIn`) and when a regular income is expected
 * (`regularOccurrences`) at the edges of the calendar: the 29th–31st in shorter months, a leap February, the DST
 * changes (last Sundays of March and October), a start in the middle of a month, yearly payments, every N weeks and
 * weekdays only. The suite runs in Europe/Kyiv (DST on 29 March and 25 October 2026); dates are built from parts.
 */
import { describe, expect, it } from 'vitest'
import {
  billingDayIn,
  isOccurrence,
  monthlyAverage,
  nextBillingAt,
  regularOccurrences,
  scheduleLabel,
  type RegularSchedule,
  type Subscription
} from '@shared/domain/finance'

const at = (y: number, m: number, d: number, h = 12, min = 0): number =>
  new Date(y, m - 1, d, h, min).getTime()

type Sub = Pick<Subscription, 'period' | 'billingDay' | 'billingMonth' | 'active' | 'startedAt'>
const sub = (s: Partial<Sub>): Sub => ({
  period: 'monthly',
  billingDay: 1,
  billingMonth: 0,
  active: true,
  startedAt: null,
  ...s
})

describe('nextBillingAt: monthly', () => {
  it('the 31st: the last day of a shorter month, the 31st again after it', () => {
    const s = sub({ billingDay: 31 })
    expect(nextBillingAt(s, at(2026, 1, 31, 9))).toBe(at(2026, 1, 31))
    expect(nextBillingAt(s, at(2026, 2, 1))).toBe(at(2026, 2, 28))
    expect(nextBillingAt(s, at(2026, 3, 1))).toBe(at(2026, 3, 31))
    expect(nextBillingAt(s, at(2026, 4, 1))).toBe(at(2026, 4, 30))
  })

  it('the 29th and 30th in February: the 28th, or the 29th in a leap year', () => {
    expect(nextBillingAt(sub({ billingDay: 29 }), at(2026, 2, 10))).toBe(at(2026, 2, 28))
    expect(nextBillingAt(sub({ billingDay: 30 }), at(2026, 2, 10))).toBe(at(2026, 2, 28))
    expect(nextBillingAt(sub({ billingDay: 30 }), at(2028, 2, 10))).toBe(at(2028, 2, 29))
    expect(nextBillingAt(sub({ billingDay: 29 }), at(2028, 2, 29, 23))).toBe(at(2028, 2, 29))
  })

  it('the billing day itself is still due all day, even late in the evening; the next morning it moves on', () => {
    const s = sub({ billingDay: 10 })
    expect(nextBillingAt(s, at(2026, 6, 10, 23, 59))).toBe(at(2026, 6, 10))
    expect(nextBillingAt(s, at(2026, 6, 11, 0, 1))).toBe(at(2026, 7, 10))
  })

  it('the year’s end: December’s day passed — January of the next year', () => {
    expect(nextBillingAt(sub({ billingDay: 15 }), at(2026, 12, 20))).toBe(at(2027, 1, 15))
  })

  it('a DST day is still noon of that day (29 March, 25 October 2026)', () => {
    const march = nextBillingAt(sub({ billingDay: 29 }), at(2026, 3, 20))!
    expect(new Date(march).getHours()).toBe(12)
    expect(march).toBe(at(2026, 3, 29))
    const oct = nextBillingAt(sub({ billingDay: 25 }), at(2026, 10, 25, 1))!
    expect(oct).toBe(at(2026, 10, 25))
    expect(new Date(oct).getHours()).toBe(12)
  })

  it('switched off — none', () => {
    expect(nextBillingAt(sub({ active: false }), at(2026, 1, 1))).toBeNull()
  })

  it('a start ahead: from the start; a start after the day in its month — the month after', () => {
    const s = sub({ billingDay: 5, startedAt: at(2026, 3, 20, 9) })
    expect(nextBillingAt(s, at(2026, 1, 1))).toBe(at(2026, 4, 5))
    // Started on the billing day itself: that day is the first.
    expect(
      nextBillingAt(sub({ billingDay: 20, startedAt: at(2026, 3, 20, 18) }), at(2026, 1, 1))
    ).toBe(at(2026, 3, 20))
  })
})

describe('nextBillingAt: yearly', () => {
  it('in its month; once the day has passed — the same month next year', () => {
    const s = sub({ period: 'yearly', billingMonth: 5, billingDay: 15 })
    expect(nextBillingAt(s, at(2026, 1, 1))).toBe(at(2026, 6, 15))
    expect(nextBillingAt(s, at(2026, 6, 15, 22))).toBe(at(2026, 6, 15))
    expect(nextBillingAt(s, at(2026, 6, 16))).toBe(at(2027, 6, 15))
  })

  it('the 29th of February: the 28th in a common year, the 29th in a leap one', () => {
    const s = sub({ period: 'yearly', billingMonth: 1, billingDay: 29 })
    expect(nextBillingAt(s, at(2026, 3, 1))).toBe(at(2027, 2, 28))
    expect(nextBillingAt(s, at(2027, 3, 1))).toBe(at(2028, 2, 29))
  })

  it('a start after this year’s day: next year’s', () => {
    const s = sub({ period: 'yearly', billingMonth: 0, billingDay: 10, startedAt: at(2026, 1, 11) })
    expect(nextBillingAt(s, at(2026, 1, 1))).toBe(at(2027, 1, 10))
  })
})

describe('billingDayIn', () => {
  it('the day clamped to the month; a yearly one only in its month', () => {
    const m = sub({ billingDay: 31 })
    expect(billingDayIn(m, '2026-04')).toBe(at(2026, 4, 30))
    expect(billingDayIn(m, '2026-02')).toBe(at(2026, 2, 28))
    expect(billingDayIn(m, '2028-02')).toBe(at(2028, 2, 29))
    const y = sub({ period: 'yearly', billingMonth: 11, billingDay: 31 })
    expect(billingDayIn(y, '2026-12')).toBe(at(2026, 12, 31))
    expect(billingDayIn(y, '2026-11')).toBeNull()
  })

  it('the month it started: due when the start is on or before the day (any hour), none when after', () => {
    expect(billingDayIn(sub({ billingDay: 5, startedAt: at(2026, 3, 5, 23) }), '2026-03')).toBe(
      at(2026, 3, 5)
    )
    expect(
      billingDayIn(sub({ billingDay: 5, startedAt: at(2026, 3, 6, 0, 1) }), '2026-03')
    ).toBeNull()
    expect(billingDayIn(sub({ billingDay: 5, startedAt: at(2026, 3, 6) }), '2026-04')).toBe(
      at(2026, 4, 5)
    )
    // Months before the start: none.
    expect(billingDayIn(sub({ billingDay: 5, startedAt: at(2026, 3, 1) }), '2026-02')).toBeNull()
  })

  it('agrees with nextBillingAt for every day of the month and start day across two years', () => {
    for (let day = 1; day <= 31; day++)
      for (let m = 0; m < 24; m += 5)
        for (const startDay of [1, 15, 28, 31]) {
          const start = new Date(2027, m, startDay, 8).getTime()
          const s = sub({ billingDay: day, startedAt: start })
          const next = nextBillingAt(s, start)!
          const d = new Date(next)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          expect(billingDayIn(s, key)).toBe(next)
        }
  })
})

/* ───────── regular income ───────── */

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

describe('regularOccurrences: the edges', () => {
  it('every Sunday of October 2026: the DST Sunday (25th) is at noon too', () => {
    const occ = regularOccurrences(sched({ period: 'week', weekday: 0 }), '2026-10')
    expect(occ.map((o) => o.key)).toEqual(['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25'])
    expect(occ.every((o) => new Date(o.dueAt).getHours() === 12)).toBe(true)
  })

  it('every 4 weeks keeps its phase over a year and both DST changes', () => {
    const s = sched({ period: 'week', weekday: 3, everyWeeks: 4, startedAt: at(2026, 1, 7) })
    const all = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].flatMap(
      (m) => regularOccurrences(s, `2026-${m}`)
    )
    expect(all).toHaveLength(13)
    for (let i = 1; i < all.length; i++)
      expect(Math.round((all[i].dueAt - all[i - 1].dueAt) / 86_400_000)).toBe(28)
  })

  it('a start mid-week: every 2 weeks counts from the first such weekday on or after it', () => {
    // Started on Thursday 5 March; Mondays every 2 weeks: 9 and 23 March, not 2 or 16.
    const s = sched({ period: 'week', weekday: 1, everyWeeks: 2, startedAt: at(2026, 3, 5) })
    expect(keys(s, '2026-03')).toEqual(['2026-03-09', '2026-03-23'])
  })

  it('«every N weeks» out of range is held to 1–4 whole weeks', () => {
    const base = { period: 'week' as const, weekday: 1, startedAt: at(2026, 3, 2) }
    expect(keys(sched({ ...base, everyWeeks: 0 }), '2026-03')).toHaveLength(5)
    expect(keys(sched({ ...base, everyWeeks: 9 }), '2026-03')).toEqual(['2026-03-02', '2026-03-30'])
    expect(keys(sched({ ...base, everyWeeks: 2.9 }), '2026-03')).toEqual([
      '2026-03-02',
      '2026-03-16',
      '2026-03-30'
    ])
  })

  it('weekdays only, started on a Saturday: the first is the Monday after', () => {
    const s = sched({ period: 'day', weekdaysOnly: true, startedAt: at(2026, 3, 7) })
    expect(keys(s, '2026-03')[0]).toBe('2026-03-09')
    // A daily one started at 23:00 is expected that very day.
    expect(keys(sched({ period: 'day', startedAt: at(2026, 3, 7, 23) }), '2026-03')[0]).toBe(
      '2026-03-07'
    )
  })

  it('a monthly income on the 29th–31st in February: the last day, once', () => {
    for (const day of [29, 30, 31]) {
      expect(regularOccurrences(sched({ day }), '2026-02')).toEqual([
        { key: '2026-02', dueAt: at(2026, 2, 28) }
      ])
      expect(regularOccurrences(sched({ day }), '2028-02')[0].dueAt).toBe(at(2028, 2, 29))
    }
  })

  it('a monthly income started after its clamped day in February: none that month', () => {
    expect(keys(sched({ day: 31, startedAt: at(2026, 2, 28, 13) }), '2026-02')).toEqual(['2026-02'])
    expect(keys(sched({ day: 31, startedAt: at(2026, 3, 1) }), '2026-02')).toEqual([])
  })

  it('a weekly key is an occurrence only of its own phase', () => {
    const s = sched({ period: 'week', weekday: 1, everyWeeks: 2, startedAt: at(2026, 3, 2) })
    expect(isOccurrence(s, '2026-03-16')).toBe(true)
    expect(isOccurrence(s, '2026-03-09')).toBe(false)
    expect(isOccurrence(s, '2026-03-01-x')).toBe(false)
    // Before the start: none.
    expect(isOccurrence(s, '2026-02-16')).toBe(false)
  })

  it('an average month of every 4 weeks, of every day, and the labels', () => {
    expect(monthlyAverage(sched({ period: 'week', everyWeeks: 4 }), 1000)).toBeCloseTo(1087.05, 2)
    expect(monthlyAverage(sched({ period: 'day' }), 100)).toBe(3043.75)
    expect(scheduleLabel(sched({ period: 'week', everyWeeks: 1 }))).toBe('щотижня')
    expect(scheduleLabel(sched({ period: 'day' }))).toBe('щодня')
    expect(scheduleLabel(sched({ period: 'month' }))).toBe('щомісяця')
  })
})
