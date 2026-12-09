import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type RefCallback,
  type RefObject
} from 'react'
import { usePageFill } from '@/components/layouts/page'

const NO_SUBSCRIPTION = (): void => undefined

/**
 * Where a virtual list scrolls. Its own box normally; the Page's scroll area while the page scrolls as one (the
 * header and the list don't fit the height together — components/layouts/page/page-model.ts). Then the list has
 * its natural height and `margin` says how far down the page it starts (TanStack Virtual's `scrollMargin`: row
 * `start` values include it). `box` goes on the list's outer box, `inner` on the box the rows are positioned in.
 */
export function useListScroller(own?: boolean): {
  box: (el: HTMLDivElement | null) => void
  inner: RefCallback<HTMLDivElement>
  /** The list's own scroll box (the virtualizer reads it when the list scrolls itself). */
  boxRef: RefObject<HTMLDivElement | null>
  page: HTMLElement | null
  margin: number
  /** The page header's strip stuck over the page's scroll (0 while the list scrolls itself): rows stop under it. */
  stick: number
} {
  const fill = usePageFill(own ? 'own' : 'list')
  const boxRef = useRef<HTMLDivElement | null>(null)
  const fillRef = fill.ref
  const box = useCallback(
    (el: HTMLDivElement | null) => {
      boxRef.current = el
      fillRef(el)
    },
    [fillRef]
  )
  const [innerEl, setInnerEl] = useState<HTMLDivElement | null>(null)
  const page = fill.scroller
  // The offset is read from the DOM as an external store: React re-reads it after each commit (a banner appeared above
  // the list) and the observer reports what grows without a render of the list (the header, a form above it).
  const subscribe = useCallback(
    (changed: () => void): (() => void) => {
      if (!page) return NO_SUBSCRIPTION
      const ro = new ResizeObserver(changed)
      for (const child of page.children) ro.observe(child)
      return () => ro.disconnect()
    },
    [page]
  )
  const margin = useSyncExternalStore(subscribe, () =>
    page && innerEl
      ? Math.round(
          innerEl.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop
        )
      : 0
  )
  return { box, inner: setInnerEl, boxRef, page, margin, stick: fill.stick }
}
