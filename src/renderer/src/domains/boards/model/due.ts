/** Midnight-due cards are treated as "all day" (no time shown). */
export function hasTime(ts: number): boolean {
  const d = new Date(ts)
  return d.getHours() !== 0 || d.getMinutes() !== 0
}

export function isOverdue(dueAt: number | null, done: boolean): boolean {
  if (!dueAt || done) return false
  return hasTime(dueAt) ? dueAt < Date.now() : dueAt < new Date().setHours(0, 0, 0, 0)
}
