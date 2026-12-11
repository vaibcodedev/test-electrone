import type { ReactElement } from 'react'
import { useMemo } from 'react'
import { useApi } from '@/api/query'
import { useSidebar } from '@/components/ui/sidebar'
import { presenceProps, usePresenceList } from '@/hooks/ui/use-presence-list'
import { useUi } from '@/stores/ui-store'
import { FinishUpdateExpanded } from './finish-update-expanded'
import { FinishUpdateFolded } from './finish-update-folded'
import { NO_STEPS, presenceKey } from './finish-update-model'

/**
 * «Завершіть оновлення (N)» above the sidebar footer: steps after an update of Vault that wait for the person (open
 * the extension, paste a new token). It reopens «Що нового» and folds away by itself once Vault sees them done.
 */
export function FinishUpdate(): ReactElement {
  const { data } = useApi('whatsNew', 'state')
  const setOpen = useUi((s) => s.setWhatsNewOpen)
  const { state } = useSidebar()
  const pending = data?.pending ?? 0
  const shown = useMemo(() => (pending > 0 ? [pending] : NO_STEPS), [pending])
  const entries = usePresenceList(shown, presenceKey)
  const onOpen = (): void => setOpen(true)
  return (
    <>
      {entries.map((entry) => (
        <div key={entry.key} {...presenceProps(entry)}>
          <div className="pb-2">
            {state === 'collapsed' ? (
              <FinishUpdateFolded pending={entry.item} onOpen={onOpen} />
            ) : (
              <FinishUpdateExpanded pending={entry.item} onOpen={onOpen} />
            )}
          </div>
        </div>
      ))}
    </>
  )
}
