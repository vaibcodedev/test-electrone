import type { WeekSnapshot } from '@shared/domain/review'
import { addDays, overlapMinutes, startOfWeek } from '../core/util'

/** Mondays (local midnight) of the last `count` weeks, the current one last. DST-safe: stepped by `addDays`. */
export function weekStarts(at: number, count: number): number[] {
  const last = startOfWeek(at)
  return Array.from({ length: count }, (_, i) => addDays(last, -7 * (count - 1 - i)))
}

/** Index of the week in `starts` a moment falls into, or -1 (same bounds as the snapshot: Monday 00:00 … Sunday 23:59:59.999). */
export function weekIndex(ts: number, starts: number[]): number {
  for (let i = starts.length - 1; i >= 0; i--) {
    if (ts >= starts[i]) return ts <= addDays(starts[i], 7) - 1 ? i : -1
  }
  return -1
}

/** How many of the moments fall into each week (empty weeks are 0). */
export function countByWeek(moments: (number | null)[], starts: number[]): number[] {
  const out = starts.map(() => 0)
  for (const ts of moments) {
    if (ts === null) continue
    const i = weekIndex(ts, starts)
    if (i >= 0) out[i]++
  }
  return out
}

/** Minutes per week; a session over Sunday midnight is split between the weeks, like in the snapshot. */
export function minutesByWeek(
  entries: { startedAt: number; endedAt: number | null; minutes: number }[],
  starts: number[],
  at: number
): number[] {
  const out = starts.map(() => 0)
  for (const e of entries)
    starts.forEach((from, i) => {
      out[i] += overlapMinutes(e, from, addDays(from, 7) - 1, at)
    })
  return out
}

/** The value of a metric in a frozen snapshot, if it has one. */
export function snapshotValue(
  snapshot: WeekSnapshot | null | undefined,
  key: string
): number | null {
  for (const s of snapshot?.sections ?? [])
    for (const m of s.metrics) if (m.key === key) return m.value
  return null
}
