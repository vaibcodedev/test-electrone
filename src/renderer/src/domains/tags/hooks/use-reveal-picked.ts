import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '@/lib/motion/motion'

/**
 * On a narrow page the picked tag's card stands first, over the list: a tag clicked far down the list opened it out
 * of sight. `pick(id)` before changing the selection; once `currentId` becomes it, the card comes into view
 * (`nearest`: beside the list, from @2xl, it is in view already and nothing moves).
 */
export function useRevealPicked(currentId: string | undefined): {
  card: RefObject<HTMLDivElement | null>
  pick: (id: string) => void
} {
  const card = useRef<HTMLDivElement>(null)
  const pending = useRef<string | null>(null)
  useEffect(() => {
    if (!currentId || pending.current !== currentId) return
    pending.current = null
    card.current?.scrollIntoView({
      block: 'nearest',
      behavior: reducedMotion() ? 'auto' : 'smooth'
    })
  }, [currentId])
  // One function for the page's life: the tag rows (memo) hold it.
  const pick = useCallback((id: string): void => {
    pending.current = id
  }, [])
  return { card, pick }
}
