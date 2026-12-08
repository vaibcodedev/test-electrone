import { describe, expect, it } from 'vitest'
import {
  PAGE_FIT_SLACK_PX,
  PAGE_LIST_MIN_PX,
  scrollsWhole
} from '../../src/renderer/src/components/layouts/page/page-model'

describe('scrollsWhole: when a page scrolls as one', () => {
  it('keeps the header in place while the list has its minimum', () => {
    expect(scrollsWhole(800, 300, false)).toBe(false)
  })

  it('scrolls as one when the header leaves the list less than the minimum', () => {
    expect(scrollsWhole(600, 600 - PAGE_LIST_MIN_PX + 1, false)).toBe(true)
  })

  it('the minimum grows with a tall page (40% of it)', () => {
    // 1000 × 0.4 = 400: 380px of list is too little.
    expect(scrollsWhole(1000, 620, false)).toBe(true)
    expect(scrollsWhole(1000, 590, false)).toBe(false)
  })

  it('a record open beside the list asks for more: 1280×680 with Борги’s tiles left it ~280px', () => {
    // The page area 626, its header 350: the list alone fits, a record pane of 276px does not.
    expect(scrollsWhole(626, 350, false)).toBe(false)
    expect(scrollsWhole(626, 350, false, 400)).toBe(true)
    expect(scrollsWhole(900, 350, false, 400)).toBe(false)
  })

  it('goes back only with spare room: a pixel of rounding does not flip it', () => {
    const fixed = 600 - PAGE_LIST_MIN_PX
    expect(scrollsWhole(600, fixed + 1, false)).toBe(true)
    expect(scrollsWhole(600, fixed - 1, true)).toBe(true)
    expect(scrollsWhole(600, fixed - PAGE_FIT_SLACK_PX - 1, true)).toBe(false)
  })

  it('an unmeasured page keeps its mode', () => {
    expect(scrollsWhole(0, 100, true)).toBe(true)
    expect(scrollsWhole(0, 100, false)).toBe(false)
  })
})
