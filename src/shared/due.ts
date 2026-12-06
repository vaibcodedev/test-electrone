import { startOfDay } from 'date-fns'

/**
 * Deadlines of board cards: a deadline stored at local midnight is a date only («all day»), any other is a moment.
 * The one rule of «прострочено» for main and renderer.
 */
export function hasTime(ts: number): boolean {
  const d = new Date(ts)
  return d.getHours() !== 0 || d.getMinutes() !== 0
}

/** A deadline with a time is missed once that moment passes; a date-only one — once its day ends. */
export function isOverdue(dueAt: number | null, done: boolean, now = Date.now()): boolean {
  if (!dueAt || done) return false
  return dueAt < (hasTime(dueAt) ? now : startOfDay(now).getTime())
}
