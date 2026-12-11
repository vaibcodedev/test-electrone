import { useEffect, useRef } from 'react'
import { useApi } from '@/api/query'
import { useUi } from '@/stores/ui-store'

/**
 * «Що нового» opens by itself once after an update of Vault (main decides: `state.open`). Closing it marks the version
 * seen, so it never comes back on its own; the plate, the guide and the settings reopen it.
 */
export function useWhatsNewAutoOpen(): void {
  const { data } = useApi('whatsNew', 'state')
  const setOpen = useUi((s) => s.setWhatsNewOpen)
  const opened = useRef(false)
  useEffect(() => {
    if (!data?.open || opened.current) return
    opened.current = true
    setOpen(true)
  }, [data?.open, setOpen])
}
