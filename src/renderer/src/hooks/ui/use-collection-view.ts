import { useCallback } from 'react'
import { useUi } from '@/stores/ui-store'
import { collectionView, type CollectionView } from '@/lib/ui/collection-view'

/**
 * «Плитки / Список» of one page, remembered between runs (`views[pageKey]` in the UI store, like the kanban of
 * «Вакансії»). Tiles unless the page says otherwise.
 */
export function useCollectionView(
  pageKey: string,
  fallback: CollectionView = 'tiles'
): [CollectionView, (view: CollectionView) => void] {
  const view = collectionView(
    useUi((s) => s.views[pageKey]),
    fallback
  )
  const set = useUi((s) => s.setView)
  const setView = useCallback((v: CollectionView) => set(pageKey, v), [set, pageKey])
  return [view, setView]
}
