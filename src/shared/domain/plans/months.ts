// Month keys (YYYY-MM).

/* ───────────── Months ───────────── */

/** yyyy-mm of the local month `ts` falls in. */
export function monthOf(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** yyyy-mm shifted by `delta` months. */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Months from `a` to `b` (b − a): 2026-11 → 2027-02 is 3. */
export function monthDiff(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number)
  const [by, bm] = b.split('-').map(Number)
  return (by - ay) * 12 + (bm - am)
}

/** Last millisecond of a yyyy-mm month (local). */
export function monthEnd(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 1).getTime() - 1
}
