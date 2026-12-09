import { useEffect, type RefObject } from 'react'

/**
 * Marks the page's scroll area with `data-list-scrolled` while the page's list (a registered region: a virtual
 * list, PageBody) is scrolled from its top: the header then draws its hairline over the rows going under it
 * (globals.css, «page-header-edge»). One capturing listener on the area: scroll events don't bubble, but they pass
 * the area on the way down, and a list in a dialog (a portal) is not inside it. Re-read when the regions change
 * (tiles turned into rows beside an opened record: a new list box, at its top). While the page scrolls as one the
 * area itself scrolls, the header sticks and its own scroll state shows the line (the mark is ignored then).
 */
export function useListScrolledMark(
  scroller: HTMLElement | null,
  regions: RefObject<Set<HTMLElement>>,
  regionsVersion: number
): void {
  useEffect(() => {
    if (!scroller) return
    const scrolled = (el: HTMLElement): boolean => scroller.contains(el) && el.scrollTop > 0
    scroller.toggleAttribute('data-list-scrolled', [...regions.current].some(scrolled))
    const onScroll = (e: Event): void => {
      const el = e.target
      if (el instanceof HTMLElement && regions.current.has(el))
        scroller.toggleAttribute('data-list-scrolled', scrolled(el))
    }
    scroller.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll, { capture: true })
      scroller.removeAttribute('data-list-scrolled')
    }
  }, [scroller, regions, regionsVersion])
}
