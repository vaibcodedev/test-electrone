import { useEffect } from 'react'

/**
 * Esc closes the popup window wherever the focus is: after a click on the title or the background it is on the
 * page itself, which the field's own handler never hears. An open menu (the text menu) takes the Esc first.
 * Capture on `window` runs before the menu's own handler, so the menu is still there to be seen.
 */
export function useEscapeCloses(close: () => void): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.isComposing) return
      if (document.querySelector('[role="menu"][data-state="open"]')) return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [close])
}
