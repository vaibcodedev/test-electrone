import { useLayoutEffect, useRef, type RefObject } from 'react'
import { EASE_SOFT, reducedMotion } from '@/lib/motion/motion'

/** How long a card takes to get to its new place. */
const GLIDE_MS = 280
/** Less than this is the same place (rounding of fractional layouts). */
const SAME_PLACE_PX = 1

/**
 * The children of `ref` marked `data-flip-key` glide to their new places when `order` (the keys in the order
 * they are drawn) changes: a favourite going to the front of a grid used to throw every card after it one place
 * on with no motion, which looked like the whole list being redrawn. Positions are taken relative to the box, so
 * a scroll between two renders is not a move; a card that has just come or gone is not animated, nor is a window
 * resize (the remembered places are refreshed when the box changes size). Reduced motion — no glide.
 */
export function useReorderGlide(ref: RefObject<HTMLElement | null>, order: string): void {
  const places = useRef(new Map<string, { x: number; y: number }>())
  const lastOrder = useRef<string | null>(null)

  useLayoutEffect(() => {
    const box = ref.current
    if (!box) {
      places.current = new Map()
      lastOrder.current = null
      return
    }
    const now = measure(box)
    if (lastOrder.current !== null && lastOrder.current !== order && !reducedMotion()) {
      for (const el of box.querySelectorAll<HTMLElement>(':scope > [data-flip-key]')) {
        const key = el.dataset.flipKey ?? ''
        const was = places.current.get(key)
        const is = now.get(key)
        if (!was || !is) continue
        const dx = was.x - is.x
        const dy = was.y - is.y
        if (Math.abs(dx) < SAME_PLACE_PX && Math.abs(dy) < SAME_PLACE_PX) continue
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }],
          { duration: GLIDE_MS, easing: EASE_SOFT }
        )
      }
    }
    places.current = now
    lastOrder.current = order
  })

  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    // A resize moves the cards without an order change: remember where they are now, or the next reorder would glide
    // from places they have left.
    const watch = new ResizeObserver(() => {
      places.current = measure(box)
    })
    watch.observe(box)
    return () => watch.disconnect()
  }, [ref])
}

function measure(box: HTMLElement): Map<string, { x: number; y: number }> {
  const origin = box.getBoundingClientRect()
  const result = new Map<string, { x: number; y: number }>()
  for (const el of box.querySelectorAll<HTMLElement>(':scope > [data-flip-key]')) {
    const r = el.getBoundingClientRect()
    result.set(el.dataset.flipKey ?? '', { x: r.left - origin.left, y: r.top - origin.top })
  }
  return result
}
