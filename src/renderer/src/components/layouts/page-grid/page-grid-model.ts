/**
 * The overview grid of a page (home, «Фриланс», «Пошук роботи», «Підсумки тижня», «База знань»): 12 columns whose
 * tiles follow the width the grid really has — container queries on the grid itself, not the window (the AI chat
 * or a small window leave the page ~300px). Three steps (docs/design-system.md → «Сітка огляду»):
 * - narrower than 36rem — one column, every tile takes the whole row;
 * - 36rem–56rem — at most two tiles a row: a tile narrower than half grows to half, a row that no longer fits
 *   wraps, and the tiles of every line share all 12 columns;
 * - from 56rem — the widths the page asked for.
 */
export const PAGE_GRID = '@container/page-grid grid grid-cols-12 gap-3'

/** Tailwind sees only whole class names, so every span of every step is written out. */
const PAIR: Record<number, string> = {
  1: '@xl/page-grid:col-span-1',
  2: '@xl/page-grid:col-span-2',
  3: '@xl/page-grid:col-span-3',
  4: '@xl/page-grid:col-span-4',
  5: '@xl/page-grid:col-span-5',
  6: '@xl/page-grid:col-span-6',
  7: '@xl/page-grid:col-span-7',
  8: '@xl/page-grid:col-span-8',
  9: '@xl/page-grid:col-span-9',
  10: '@xl/page-grid:col-span-10',
  11: '@xl/page-grid:col-span-11',
  12: '@xl/page-grid:col-span-12'
}

const WIDE: Record<number, string> = {
  1: '@4xl/page-grid:col-span-1',
  2: '@4xl/page-grid:col-span-2',
  3: '@4xl/page-grid:col-span-3',
  4: '@4xl/page-grid:col-span-4',
  5: '@4xl/page-grid:col-span-5',
  6: '@4xl/page-grid:col-span-6',
  7: '@4xl/page-grid:col-span-7',
  8: '@4xl/page-grid:col-span-8',
  9: '@4xl/page-grid:col-span-9',
  10: '@4xl/page-grid:col-span-10',
  11: '@4xl/page-grid:col-span-11',
  12: '@4xl/page-grid:col-span-12'
}

/** The narrowest tile of the two-a-row step: half the grid. */
const HALF = 6

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0)

/**
 * The tiles of one row share all 12 columns in proportion to their base widths:
 * [6,3,3] stays, [6,3] → [8,4], [3,3] → [6,6], [7] → [12]. Whole columns, the sum is always 12; the
 * columns left over by rounding down go to the largest remainders (the first tile on a tie).
 */
export function rowSpans(bases: number[]): number[] {
  if (bases.length === 0) return []
  const total = sum(bases)
  const raw = bases.map((b) => (b * 12) / total)
  const spans = raw.map((r) => Math.max(1, Math.floor(r)))
  let left = 12 - sum(spans)
  const byRemainder = raw
    .map((r, i) => ({ i, rest: r - Math.floor(r) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (let k = 0; left > 0; k = (k + 1) % byRemainder.length, left--) spans[byRemainder[k].i]++
  return spans
}

/**
 * Spans of the two-a-row step: every tile at least half, tiles fill a line in their order while they fit,
 * and each line shares all 12 columns: [6,3,3] → [6,6,12], [4,4,4] → [6,6,12], [4,8] → [12,12], [6,6] → [6,6].
 */
export function pairSpans(spans: number[]): number[] {
  const out: number[] = []
  let line: number[] = []
  for (const n of spans) {
    const half = Math.max(n, HALF)
    if (line.length && sum(line) + half > 12) {
      out.push(...rowSpans(line))
      line = []
    }
    line.push(half)
  }
  out.push(...rowSpans(line))
  return out
}

/**
 * Classes of the tiles of one row of `PAGE_GRID`, in order. `bases` — their widths on a wide page (scaled to fill
 * 12 columns when a tile of the row is hidden). `const [money, funnel] = gridRow([4, 8])`.
 */
export function gridRow(bases: number[]): string[] {
  const wide = rowSpans(bases)
  const pair = pairSpans(wide)
  return wide.map((n, i) => `col-span-12 ${PAIR[pair[i]]} ${WIDE[n]}`)
}

/**
 * Class of each tile of a list of equal tiles on `PAGE_GRID` (goals): `span` of 12 on a wide page, two a row in
 * the middle step, one a row when narrow. The last line may stay part-filled, like any list.
 */
export function gridTile(span: number): string {
  return `col-span-12 ${PAIR[Math.max(span, HALF)]} ${WIDE[span]}`
}
