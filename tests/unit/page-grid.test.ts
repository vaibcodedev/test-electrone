/** Page grid: the tiles left in a row share all 12 columns, and narrow steps never leave a line half-filled. */
import { describe, expect, it } from 'vitest'
import { gridRow, gridTile, pairSpans, rowSpans } from '@/components/layouts/page-grid'

const ROWS = [
  [6, 3, 3],
  [6, 3],
  [3, 3],
  [7],
  [5],
  [4, 4, 4],
  [6, 6],
  [7, 5],
  [3],
  [6],
  [5, 7],
  [4, 8],
  [5, 3, 4]
]

/** Sums of consecutive lines: every line of a step must fill exactly 12 columns. */
function lines(spans: number[]): number[] {
  const out: number[] = []
  let line = 0
  for (const s of spans) {
    if (line + s > 12) {
      out.push(line)
      line = 0
    }
    line += s
  }
  out.push(line)
  return out
}

describe('rowSpans', () => {
  it('splits 12 columns in proportion to the base widths', () => {
    expect(rowSpans([6, 3, 3])).toEqual([6, 3, 3])
    expect(rowSpans([6, 3])).toEqual([8, 4])
    expect(rowSpans([3, 3])).toEqual([6, 6])
    expect(rowSpans([7])).toEqual([12])
    expect(rowSpans([7, 5])).toEqual([7, 5])
    expect(rowSpans([])).toEqual([])
  })

  it('always fills the row', () => {
    for (const bases of ROWS) expect(rowSpans(bases).reduce((a, b) => a + b, 0)).toBe(12)
  })
})

describe('pairSpans', () => {
  it('puts at most two tiles in a line, each at least half', () => {
    expect(pairSpans([6, 3, 3])).toEqual([6, 6, 12])
    expect(pairSpans([4, 4, 4])).toEqual([6, 6, 12])
    expect(pairSpans([4, 8])).toEqual([12, 12])
    expect(pairSpans([6, 6])).toEqual([6, 6])
    expect(pairSpans([7, 5])).toEqual([12, 12])
    expect(pairSpans([12])).toEqual([12])
  })

  it('fills every line', () => {
    for (const bases of ROWS) {
      const spans = pairSpans(rowSpans(bases))
      expect(spans.every((s) => s >= 6)).toBe(true)
      expect(lines(spans).every((l) => l === 12)).toBe(true)
    }
  })
})

describe('gridRow', () => {
  it('gives every tile one class per step', () => {
    expect(gridRow([6, 3, 3])).toEqual([
      'col-span-12 @xl/page-grid:col-span-6 @4xl/page-grid:col-span-6',
      'col-span-12 @xl/page-grid:col-span-6 @4xl/page-grid:col-span-3',
      'col-span-12 @xl/page-grid:col-span-12 @4xl/page-grid:col-span-3'
    ])
  })

  it('has a class for every span it can give', () => {
    for (const bases of ROWS) for (const c of gridRow(bases)) expect(c).not.toMatch(/undefined/)
  })

  it('lays equal tiles two a row in the middle step', () => {
    expect(gridTile(4)).toBe('col-span-12 @xl/page-grid:col-span-6 @4xl/page-grid:col-span-4')
    expect(gridTile(12)).toBe('col-span-12 @xl/page-grid:col-span-12 @4xl/page-grid:col-span-12')
  })
})
