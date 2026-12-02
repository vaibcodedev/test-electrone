// Week boundaries are asserted in Kyiv time: DST ends 2026-10-25 (that week has 169 hours).
process.env.TZ = 'Europe/Kyiv'

import { describe, expect, it } from 'vitest'
import { addDays, dayKey } from '@main/core/util'
import {
  countByWeek,
  minutesByWeek,
  snapshotValue,
  weekIndex,
  weekStarts
} from '@main/services/weekly-review-series-math'
import type { WeekSnapshot } from '@shared/domain/review'

const at = (s: string): number => new Date(s).getTime()

describe('weekStarts', () => {
  it('gives Mondays, the current week last, across the DST change', () => {
    const starts = weekStarts(at('2026-11-04T12:00:00'), 4)
    expect(starts.map(dayKey)).toEqual(['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'])
    // The week of 19 Oct is 7 local days though 169 hours long.
    expect(starts[2] - starts[1]).toBe(7 * 24 * 3600_000 + 3600_000)
    for (const s of starts) expect(new Date(s).getHours()).toBe(0)
  })
})

describe('countByWeek', () => {
  const starts = weekStarts(at('2026-11-04T12:00:00'), 4)
  it('puts moments on the week edges into the right week and fills empty weeks with 0', () => {
    const sunday = addDays(starts[2], 7) - 1
    expect(weekIndex(starts[0], starts)).toBe(0)
    expect(weekIndex(sunday, starts)).toBe(2)
    expect(weekIndex(sunday + 1, starts)).toBe(3)
    expect(weekIndex(starts[0] - 1, starts)).toBe(-1)
    expect(weekIndex(addDays(starts[3], 7), starts)).toBe(-1)
    expect(countByWeek([starts[0], sunday, sunday + 1, null, starts[0] - 1], starts)).toEqual([
      1, 0, 1, 1
    ])
  })
})

describe('minutesByWeek', () => {
  it('splits a session over Sunday midnight', () => {
    const starts = weekStarts(at('2026-11-04T12:00:00'), 2)
    const midnight = starts[1]
    const e = { startedAt: midnight - 30 * 60_000, endedAt: midnight + 30 * 60_000, minutes: 60 }
    expect(minutesByWeek([e], starts, midnight + DAY)).toEqual([30, 30])
  })
  it('is 0 for empty weeks', () => {
    expect(minutesByWeek([], weekStarts(at('2026-11-04T12:00:00'), 3), 0)).toEqual([0, 0, 0])
  })
})

const DAY = 86_400_000

describe('snapshotValue', () => {
  const snap = {
    sections: [{ id: 'work', title: '', metrics: [{ key: 'ideas', value: 7 }] }]
  } as unknown as WeekSnapshot
  it('reads a metric of a frozen snapshot', () => {
    expect(snapshotValue(snap, 'ideas')).toBe(7)
    expect(snapshotValue(snap, 'notes')).toBeNull()
    expect(snapshotValue(null, 'ideas')).toBeNull()
  })
})
