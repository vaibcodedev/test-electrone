import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { keyboardLast, pageHeading, rescueFocus, trackInput } from '@/lib/ui/focus'

/** Big editable surfaces scroll their caret themselves (CodeMirror); bringing the whole box in would jump. */
const SELF_SCROLLING = '.cm-editor, [contenteditable="true"]'

/**
 * Keyboard focus for the whole window (AppShell), docs/design-system.md §17 «Фокус»:
 * - an element focused from the keyboard is brought whole into its scroll box — the browser scrolls only a hidden one,
 *   not one half under an edge fade or a ring cut by the bottom of the page. `nearest` in every direction and only
 *   the nearest box: nothing moves when it is visible, and an outer box (the shell, a restored list) is left alone;
 * - after going to another page (Ctrl+K, G-keys, Alt+1…9, a link that went away with the old page) focus lost on
 *   <body> goes to the new page's heading, without a ring.
 */
export function useKeyboardFocus(): void {
  useEffect(() => trackInput(), [])
  useEffect(() => {
    let frame = 0
    const onFocusIn = (e: FocusEvent): void => {
      const el = e.target
      if (!(el instanceof HTMLElement) || !keyboardLast() || !el.matches(':focus-visible')) return
      if (el.closest(SELF_SCROLLING)) return
      cancelAnimationFrame(frame)
      // After the focus moved: a menu or a list positions itself in the same frame.
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== el) return
        el.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          container: 'nearest'
        } as ScrollIntoViewOptions)
      })
    }
    document.addEventListener('focusin', onFocusIn)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [])
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // The page may still be loading (a lazy chunk, its skeleton): its heading is waited for.
    return rescueFocus(pageHeading, { ms: 2000 })
  }, [pathname])
}
