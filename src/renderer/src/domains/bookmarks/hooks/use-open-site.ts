import { useCallback } from 'react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'

/** «Відкрити сайт»: the browser, and the bookmark goes up in «Нещодавно відкриті». */
export function useOpenSite(): (b: Pick<Bookmark, 'id' | 'url'>) => void {
  const { mutate } = useApiMutation('bookmarks', 'markOpened', { silent: true })
  return useCallback(
    (b) => {
      const url = b.url.trim()
      if (!url) return
      void openUrl(url)
      mutate(b.id)
    },
    [mutate]
  )
}
