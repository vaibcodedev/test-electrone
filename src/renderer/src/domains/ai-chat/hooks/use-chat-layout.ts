import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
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
    // Only when the focus went down with the panel: a click elsewhere already moved it on purpose.
    if (document.activeElement === document.body || !document.activeElement) target?.focus()
  }, [open])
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
