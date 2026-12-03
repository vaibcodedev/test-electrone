/** «Плитки / Список»: what a stored value means and when the tiles are drawn. */
import { describe, expect, it } from 'vitest'
import { collectionView, showsTiles } from '@/lib/ui/collection-view'

describe('collectionView', () => {
  it('tiles by default — nothing stored yet', () => {
    expect(collectionView(undefined)).toBe('tiles')
  })

  it('keeps the stored choice', () => {
    expect(collectionView('list')).toBe('list')
    expect(collectionView('tiles', 'list')).toBe('tiles')
  })

  it('an unknown value (old or hand-edited store) is the page default', () => {
    expect(collectionView('kanban')).toBe('tiles')
    expect(collectionView('', 'list')).toBe('list')
  })
})

describe('showsTiles', () => {
  it('tiles only while no record pane stands beside them', () => {
    expect(showsTiles('tiles', false)).toBe(true)
    expect(showsTiles('tiles', true)).toBe(false)
    expect(showsTiles('list', false)).toBe(false)
  })
})
