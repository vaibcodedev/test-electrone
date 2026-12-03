import type { ReactElement } from 'react'
import { useApi } from '@/api/query'
import { accelToKeys, DEFAULT_QUICK_ADD } from '@/app/shortcuts'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { EmptyState } from '@/components/common/feedback/empty-state'

/** No bookmarks yet: the field above is the way in (and quick add from any screen). */
export function BookmarksEmpty(): ReactElement {
  const { data: settings } = useApi('settings', 'get')
  const keys = accelToKeys(settings?.quickAddShortcut || DEFAULT_QUICK_ADD)
  return (
    <EmptyState
      illustration="bookmark"
      title="Закладок поки немає"
      hint={
        <>
          Вставте посилання в поле вище
          {settings?.fetchLinkMeta === false
            ? ' — закладка збережеться одразу.'
            : ' — назва, опис і картинка сайту підтягнуться самі.'}{' '}
          {/* Kept whole: the line used to break at the hyphen («з будь-» / «якого екрана»). */}З{' '}
          <span className="whitespace-nowrap">будь-якого</span> екрана — швидке додавання{' '}
          <KbdGroup>
            {keys.map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </KbdGroup>
          .
        </>
      }
    />
  )
}
