import { useEffect, useSyncExternalStore } from 'react'

/** How many modal dialogs are on screen now (their content mounted, the exit animation included). */
let shown = 0
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Counts a modal dialog while the calling component is mounted: call it inside the dialog's content. */
export function useMarkModal(): void {
  useEffect(() => {
    shown++
    emit()
    return () => {
      shown--
      emit()
    }
  }, [])
}

/** Whether a modal dialog is on screen: the toasts then move to the top (a tall dialog's buttons are at the bottom). */
export function useModalOpen(): boolean {
  return useSyncExternalStore(subscribe, () => shown > 0)
}
