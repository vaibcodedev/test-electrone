import { useCallback, useRef, useState, type RefCallback, type RefObject } from 'react'
import { OVERLAY_COLLISION } from '@/lib/ui/collision'

export type FitSide = 'bottom' | 'right' | 'left'

/** PopoverContent's default sideOffset. */
const OFFSET_PX = 4

/**
 * Where the calendar opens so that all of it is on screen. Below its field as usual (Radix flips it above by itself
 * when only that side has room); when neither side holds it — a date with time (calendar + «Час» + «Готово») in a
 * dialog on a 640px window — beside the field, where the whole window height is free: below it lost «Час» and
 * «Готово» under a scroll. The content is measured as it mounts, before Radix places it (no visible jump).
 * Returns the side and the refs for the trigger and the content.
 */
export function useFitSide(): [
  FitSide,
  RefObject<HTMLButtonElement | null>,
  RefCallback<HTMLDivElement>
] {
  const [side, setSide] = useState<FitSide>('bottom')
  const trigger = useRef<HTMLButtonElement>(null)
  const content = useCallback((el: HTMLDivElement | null): void => {
    if (!el || !trigger.current) return
    const r = trigger.current.getBoundingClientRect()
    const need = el.scrollHeight
    const below = window.innerHeight - r.bottom - OVERLAY_COLLISION.bottom - OFFSET_PX
    const above = r.top - OVERLAY_COLLISION.top - OFFSET_PX
    const right = window.innerWidth - r.right - OVERLAY_COLLISION.right - OFFSET_PX
    const left = r.left - OVERLAY_COLLISION.left - OFFSET_PX
    setSide(below >= need || above >= need ? 'bottom' : right >= left ? 'right' : 'left')
  }, [])
  return [side, trigger, content]
}
