import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { PageFrame } from './page-frame'
import { pickRegion, scrollsWhole } from './page-model'
import { useListScrolledMark } from './use-list-scrolled-mark'

const FITS = { whole: false, fixed: 0, viewport: 0, below: 0 }

/** A box inside the page's region that asks for `px` of height (PageFrame.need). */
interface PageNeed {
  px: number
  el: HTMLElement | null
  /** The rest of the region besides the box, from the last measure in place. */
  extra: number
}

/**
 * Decides whether a Page scrolls as one area (page-model.ts) and gives its frame to the lists inside. The ref goes
 * on the page's scroll area. `fixed` = the area's content height minus the list region's: the same in both modes
 * (the region fills the rest in one and takes its natural height in the other), so the decision never flips back
 * and forth by itself. Measured from a ResizeObserver, applied with flushSync in the same frame (no flash of the
 * squeezed list); the area itself is never resized by the result, so the observer can't loop.
 */
export function usePageFit(): [PageFrame, (el: HTMLDivElement | null) => void] {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const regions = useRef(new Set<HTMLElement>())
  const [regionsVersion, bump] = useReducer((n: number) => n + 1, 0)
  const [fit, setFit] = useState(FITS)
  const [stick, setStick] = useState(0)
  // The mode last applied (only `measure` changes it): read by the observer without re-attaching it.
  const current = useRef(FITS)

  const register = useCallback((el: HTMLElement) => {
    regions.current.add(el)
    bump()
    return () => {
      regions.current.delete(el)
      bump()
    }
  }, [])
  const needs = useRef(new Set<PageNeed>())
  const need = useCallback((px: number, el?: HTMLElement | null) => {
    const n: PageNeed = { px, el: el ?? null, extra: 0 }
    needs.current.add(n)
    bump()
    return () => {
      needs.current.delete(n)
      bump()
    }
  }, [])

  useLayoutEffect(() => {
    if (!scroller) return
    const measure = (): void => {
      const region = pickRegion(scroller, regions.current)
      const prev = current.current
      let next = FITS
      if (region instanceof HTMLElement) {
        const fixed = Math.round(scroller.scrollHeight - region.offsetHeight)
        const viewport = scroller.clientHeight
        // What else the region holds above the asking box (tiles, gaps, paddings), measured while the region fills
        // the rest; while the page scrolls as one the last measure stands (the box has its natural height then).
        for (const n of needs.current)
          if (n.el?.isConnected && !prev.whole)
            n.extra = Math.max(0, region.offsetHeight - n.el.offsetHeight)
        const needed = Math.max(0, ...[...needs.current].map((n) => n.px + n.extra))
        // The page's own space under the region (its bottom padding): a box as tall as the screen leaves it out, or
        // scrolled to the end its top went under the page's edge.
        const box = scroller.getBoundingClientRect()
        const below = Math.max(
          0,
          Math.round(
            scroller.scrollHeight -
              (region.getBoundingClientRect().bottom - box.top + scroller.scrollTop)
          )
        )
        next = {
          whole: scrollsWhole(viewport, fixed, prev.whole, needed),
          fixed,
          viewport,
          below
        }
      }
      if (
        next.whole === prev.whole &&
        Math.abs(next.fixed - prev.fixed) < 1 &&
        Math.abs(next.viewport - prev.viewport) < 1 &&
        Math.abs(next.below - prev.below) < 1
      )
        return
      current.current = next
      flushSync(() => setFit(next))
    }
    // The area (its height), its children (a header growing while the page scrolls as one) and the region (it
    // shrinks when a banner appears while it fills the rest). New children re-attach the observer.
    const ro = new ResizeObserver(measure)
    const observe = (): void => {
      ro.disconnect()
      ro.observe(scroller)
      for (const child of scroller.children) ro.observe(child)
      const region = pickRegion(scroller, regions.current)
      if (region) ro.observe(region)
    }
    observe()
    const mo = new MutationObserver(observe)
    mo.observe(scroller, { childList: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [scroller, regionsVersion])

  useListScrolledMark(scroller, regions, regionsVersion)

  const frame = useMemo(
    () => ({ ...fit, stick: fit.whole ? stick : 0, setStick, scroller, register, need }),
    [fit, stick, scroller, register, need]
  )
  return [frame, setScroller]
}
