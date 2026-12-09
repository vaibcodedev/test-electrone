import type { ReactElement } from 'react'
import { useMemo } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { useSidebar } from '@/components/ui/sidebar'
import { presenceProps, usePresenceList } from '@/hooks/ui/use-presence-list'
import { UpdateBannerExpanded } from './update-banner-expanded'
import { UpdateBannerFolded } from './update-banner-folded'
import { isShownUpdate, NO_UPDATE, presenceKey } from './update-banner-model'

/**
 * Update plate above the sidebar footer: visible from every screen, not only in Settings.
 * An ink card (balances the lime greeting card at the top of the sidebar); only its button is lime:
 * downloading → progress; downloaded → «Перезапустити й оновити»; found, auto-download off → «Завантажити».
 * Nothing for the other states, so it never takes room for nothing; it unfolds when an update appears and folds
 * away when it is gone (usePresenceList), so the footer never jumps.
 */
export function UpdateBanner(): ReactElement {
  const { data: status } = useApi('updates', 'status')
  const install = useApiMutation('updates', 'install')
  const { state } = useSidebar()
  const shown = useMemo(() => (isShownUpdate(status) ? [status] : NO_UPDATE), [status])
  const entries = usePresenceList(shown, presenceKey)
  const props = { installing: install.isPending, onInstall: () => install.mutate(undefined) }
  return (
    <>
      {entries.map((entry) => (
        // The spacing below the plate is inside the folding row (pb-2): a padding on the row itself would keep
        // it from folding to zero height.
        <div key={entry.key} {...presenceProps(entry)}>
          <div className="pb-2">
            {state === 'collapsed' ? (
              <UpdateBannerFolded update={entry.item} {...props} />
            ) : (
              <UpdateBannerExpanded update={entry.item} {...props} />
            )}
          </div>
        </div>
      ))}
    </>
  )
}
