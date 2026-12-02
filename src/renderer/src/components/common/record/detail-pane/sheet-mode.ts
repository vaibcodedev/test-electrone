import { useEffect, useRef, type RefObject } from 'react'
import type { DetailMode } from '../detail-mode-model'

/**
 * Record editors inside a Sheet: Radix closes the sheet itself on Esc / outside click, bypassing
 * «Зберегти зміни?». The editor publishes its mode into this ref; the sheet routes closing through it.
 */
export function useModeRef(): RefObject<DetailMode | null> {
  return useRef<DetailMode | null>(null)
}

/** Call inside the editor: keeps the sheet's ref pointed at the current mode. */
export function usePublishMode(
  ref: RefObject<DetailMode | null> | undefined,
  mode: DetailMode
): void {
  useEffect(() => {
    if (!ref) return
    ref.current = mode
    return () => {
      ref.current = null
    }
  }, [ref, mode])
}

/** `onOpenChange` for <Sheet> and `onEscapeKeyDown` for <SheetContent> of a record editor. */
export function guardSheet(
  ref: RefObject<DetailMode | null>,
  close: () => void
): { onOpenChange: (open: boolean) => void; onEscapeKeyDown: (e: KeyboardEvent) => void } {
  return {
    onOpenChange: (open: boolean): void => {
      if (open) return
      const m = ref.current
      if (m?.confirmClose) m.confirmClose(close)
      else close()
    },
    onEscapeKeyDown: (e: KeyboardEvent): void => {
      const m = ref.current
      // Esc while editing leaves editing first (same as a DetailPane), the next Esc closes.
      if (m?.editing) {
        e.preventDefault()
        if (m.exit) m.exit(close)
        else m.setEditing(false)
      }
    }
  }
}
