import { useContext, useState } from 'react'
import { focusIfAble } from '@/lib/ui/focus'
import { OverlayOpenContext } from './use-overlay-hold'

/** What opened the overlay: the focused element, or for an item of a menu (gone with the menu) the menu's button. */
function openerOf(el: Element | null): Element | null {
  if (!el || el === document.body) return null
  const menu = el.closest('[role="menu"]')
  if (!menu?.id) return el
  return document.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`)
}

/**
 * `onCloseAutoFocus` for the content of a Dialog, Sheet or AlertDialog. Radix gives focus back to its Trigger only:
 * an overlay opened by state (`open={!!x}`, a menu item, a shortcut) left focus on <body>, and the next Tab started
 * from the top of the window. The element focused when it opened takes focus back, if it is still there; a handler
 * of the overlay's own (`onCloseAutoFocus` with preventDefault) wins.
 */
export function useReturnFocus(own?: (e: Event) => void): (e: Event) => void {
  const open = useContext(OverlayOpenContext)
  // Taken during the render that opens it: by its effects Radix has already moved focus inside.
  const [seen, setSeen] = useState<{ open: boolean | undefined; from: Element | null }>(() => ({
    open,
    from: open ? openerOf(document.activeElement) : null
  }))
  if (open !== seen.open)
    setSeen({ open, from: open ? openerOf(document.activeElement) : seen.from })
  return (e) => {
    own?.(e)
    if (!e.defaultPrevented && focusIfAble(seen.from)) e.preventDefault()
  }
}
