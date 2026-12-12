import { now, startOfDay } from '../../core/util'

/**
 * Switching a regular payment or income back on starts it today (if it started earlier): the months it was off stay as
 * they were instead of filling with «не позначено» again.
 */
export function switchedOn(
  cur: { active: boolean; startedAt: number | null },
  patch: { active?: boolean; startedAt?: number | null }
): { startedAt?: number } {
  if (patch.active !== true || cur.active) return {}
  const today = startOfDay(now())
  const start = patch.startedAt !== undefined ? patch.startedAt : cur.startedAt
  return start === null || start < today ? { startedAt: today } : {}
}
