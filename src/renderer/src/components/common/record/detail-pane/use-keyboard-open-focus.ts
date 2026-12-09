import { useEffect } from 'react'
import { isEditableTarget } from '@/lib/platform/dom'
import { activatedByKey, activeElement, recordTitle, rescueFocus } from '@/lib/ui/focus'

/**
 * A record opened from the keyboard (Enter on a row or tile) takes focus into its pane — on its name — so the next
 * Tab goes through the record instead of the rest of the list; Enter in Ctrl+K too. Opened by the pointer, focus
 * stays where it was. Not from a field of the page (quick add: Enter there creates the record, and the person goes
 * on typing).
 */
export function useKeyboardOpenFocus(root: HTMLElement | null, id: string): void {
  useEffect(() => {
    if (!root || !activatedByKey()) return
    const from = activeElement()
    if (root.contains(from) || (isEditableTarget(from) && !from?.closest('[role="dialog"]'))) return
    return rescueFocus(() => recordTitle(root), { ms: 1000, from })
  }, [root, id])
}
