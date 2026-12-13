/**
 * Loading shapes over an empty base (docs/design-system.md §11) and the routes Ctrl+K warms up before Enter.
 */
import { describe, expect, it } from 'vitest'
import {
  emptyBaseShape,
  type SkeletonShape
} from '@/components/common/feedback/page-skeleton/page-skeleton-model'
import { routeOfValue, VALUE } from '@/domains/search/model/palette'

describe('emptyBaseShape', () => {
  const list: SkeletonShape = {
    base: 'note',
    header: { actions: 2 },
    filters: { chips: 3, tags: true },
    list: { rows: { height: 84 }, lead: 44 }
  }

  it('keeps the header, hides the filter row in place and drops the list stubs but the quick-add field', () => {
    expect(emptyBaseShape(list)).toEqual({
      header: { actions: 2 },
      hub: undefined,
      filters: { chips: 3, tags: true, hidden: true },
      list: { lead: 44 },
      gap: undefined
    })
  })

  it('lays the page’s own empty look over it (cards of an overview, its gap)', () => {
    const shape = emptyBaseShape({
      ...list,
      gap: 16,
      empty: { header: { actions: 1 }, filters: undefined, blocks: [[{ span: 1, height: 118 }]] }
    })
    expect(shape.header).toEqual({ actions: 1 })
    expect(shape.filters).toBeUndefined()
    expect(shape.blocks).toEqual([[{ span: 1, height: 118 }]])
    expect(shape.gap).toBe(16)
  })
})

describe('routeOfValue', () => {
  it('leads a section and a record to their pages', () => {
    expect(routeOfValue(VALUE.nav('/finance'))).toBe('/finance')
    expect(routeOfValue(VALUE.hit({ type: 'idea', id: 'a1' }))).toBe('/ideas?open=a1')
    expect(routeOfValue(VALUE.recent({ type: 'board', id: 'b1' }))).toBe('/boards/b1')
    expect(routeOfValue(VALUE.fav({ type: 'client', id: 'c1' }))).toBe('/clients/c1')
  })

  it('has no page for actions, prefixes and unknown values', () => {
    expect(routeOfValue(VALUE.action('retry'))).toBeNull()
    expect(routeOfValue(VALUE.prefix('idea'))).toBeNull()
    expect(routeOfValue('toString:x')).toBeNull()
  })
})
