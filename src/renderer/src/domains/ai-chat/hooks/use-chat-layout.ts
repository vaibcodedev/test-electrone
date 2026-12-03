import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLocation } from 'react-router'
import { paneExitMs } from '@/lib/motion/motion'
import { withViewTransition } from '@/lib/motion/view-transition'
import { useUi } from '@/stores/ui-store'

/** Remember where focus was before the panel took it; give it back when the panel closes from inside. */
export function useChatFocusReturn(open: boolean): void {
  const before = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (open === wasOpen.current) return
    wasOpen.current = open
    if (open) {
      const el = document.activeElement
      before.current = el instanceof HTMLElement && el !== document.body ? el : null
      return
    }
    const target = before.current?.isConnected
      ? before.current
      : document.querySelector<HTMLElement>('[data-ai-chat-toggle]')
    before.current = null
    // Only when the focus went down with the panel: a click elsewhere already moved it on purpose. The panel stays
    // for its exit motion (inert), so focus may still sit inside it.
    const active = document.activeElement
    const inChat = !!active && !!document.getElementById('ai-chat')?.contains(active)
    if (!active || active === document.body || inChat) target?.focus()
  }, [open])
}

/**
 * The panel's own presence: it shows at once on open (its enter motion plays) and stays for its exit motion on
 * close, inert; then it goes and the page takes the freed width in one cross-fade of `scope` (a view transition
 * of the layout alone) instead of a jump. True while it is leaving.
 */
export function useChatPresence(open: boolean, scope: RefObject<HTMLElement | null>): boolean {
  const [shown, setShown] = useState(open)
  // Adjusted during render: no frame without the panel after Ctrl+J.
  if (open && !shown) setShown(true)
  const closing = !open && shown
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(
      () => withViewTransition(() => setShown(false), scope.current),
      paneExitMs()
    )
    return () => clearTimeout(timer)
  }, [closing, scope])
  return closing
}

/**
 * Any move from the full-page chat («Відкрити», a source, a link in an answer) opened the record under it, where
 * nothing seemed to happen: the chat goes back to a panel and the record shows up next to it. By the address, not
 * location.key: a hash changed directly (a link, the address bar) keeps the key.
 */
export function useLeaveFullOnNavigate(): void {
  const { pathname, search } = useLocation()
  const address = pathname + search
  const setFull = useUi((s) => s.setAiChatFull)
  const seen = useRef(address)
  useEffect(() => {
    if (seen.current === address) return
    seen.current = address
    setFull(false)
  }, [address, setFull])
}
