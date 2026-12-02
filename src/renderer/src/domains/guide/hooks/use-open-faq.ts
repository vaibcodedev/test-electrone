import { useCallback, useState } from 'react'

/** Which FAQ answers are expanded: `setOpen` toggles one, `open` expands one (deep links). */
export function useOpenFaq(): {
  openIds: Set<string>
  setOpen: (id: string, open: boolean) => void
  open: (id: string) => void
} {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set())
  const setOpen = useCallback(
    (id: string, open: boolean): void =>
      setOpenIds((prev) => {
        const next = new Set(prev)
        if (open) next.add(id)
        else next.delete(id)
        return next
      }),
    []
  )
  const open = useCallback((id: string) => setOpen(id, true), [setOpen])
  return { openIds, setOpen, open }
}
