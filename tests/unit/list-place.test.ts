/** The reading place of a virtual list kept across a remount (tiles ↔ rows beside a record, «Назад» to a list). */
import { describe, expect, it } from 'vitest'
import { choosePlace, placeAt } from '@/components/common/data/virtual-list/list-place-model'

const rows = (starts: number[], height: number): { index: number; start: number; end: number }[] =>
  starts.map((start, index) => ({ index, start, end: start + height }))
const key = (row: number): string => `r${row}`

describe('placeAt', () => {
  it('names the first row still on screen and how far past its top the list is', () => {
    const r = rows([0, 112, 224, 336], 100)
    expect(placeAt(250, r, key)).toEqual({ key: 'r2', offset: 26 })
    // In the gap after a row: the next one, from its top.
    expect(placeAt(105, r, key)).toEqual({ key: 'r1', offset: 0 })
  })

  it('a list at its top has no place to keep', () => {
    expect(placeAt(0, rows([0, 112], 100), key)).toBeNull()
    // Following the page's scroll: rows start below the header (scrollMargin), the page is not yet past them.
    expect(placeAt(120, rows([300, 412], 100), key)).toBeNull()
  })

  it('counts from the list on the page: row starts include the margin above it', () => {
    expect(placeAt(450, rows([300, 412, 524], 100), key)).toEqual({ key: 'r1', offset: 38 })
  })

  it('no place when the row holds no record (the end note)', () => {
    expect(placeAt(250, rows([0, 112, 224], 100), (i) => (i < 2 ? key(i) : undefined))).toBeNull()
  })
})

describe('choosePlace', () => {
  const owner = {}
  const mine = (key: string, offset = 0): { key: string; offset: number; owner: object } => ({
    key,
    offset,
    owner
  })
  const any = (): boolean => true

  it('the same kind of rows goes back exactly', () => {
    expect(choosePlace({ grid: mine('a', 30), last: 'grid' }, 'grid', any)).toEqual({
      place: mine('a', 30),
      exact: true,
      mustShow: null
    })
  })

  it('tiles after the list beside a record: their own place, keeping the list’s first record in view', () => {
    const entry = { grid: mine('a', 30), list: mine('k', 12), last: 'list' as const }
    expect(choosePlace(entry, 'grid', any)).toEqual({
      place: mine('a', 30),
      exact: true,
      mustShow: 'k'
    })
    // The record open last is what must stay in view, when known.
    expect(
      choosePlace({ ...entry, list: { ...mine('k', 12), seen: 'x' } }, 'grid', any)?.mustShow
    ).toBe('x')
    // Never shown as tiles yet: from the list's first record.
    expect(choosePlace({ list: mine('k', 12), last: 'list' }, 'grid', any)).toEqual({
      place: mine('k', 12),
      exact: false,
      mustShow: null
    })
  })

  it('a place of another collection is not used (the page opened anew, not by «Назад»)', () => {
    expect(
      choosePlace({ grid: mine('a'), last: 'grid' }, 'grid', (p) => p.owner !== owner)
    ).toBeNull()
    expect(choosePlace(undefined, 'grid', any)).toBeNull()
    // At the top when it went: nothing to restore.
    expect(choosePlace({ last: 'grid' }, 'grid', any)).toBeNull()
  })
})
