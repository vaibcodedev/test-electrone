import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefCallback
} from 'react'

/** What a Page tells the lists and panes inside it about its scroll (see page-model.ts). */
export interface PageFrame {
  /** The page scrolls as one area: the header and the list don't fit its height together. */
  whole: boolean
  /** The page's scroll area. */
  scroller: HTMLElement | null
  /** Height of everything but the list region; lists re-measure their offset when it changes. */
  fixed: number
  /** The page's visible height. */
  viewport: number
  /** The page's own space under the list region (its bottom padding). */
  below: number
  /**
   * While the page scrolls as one: the height of the header's strip that stays on top (its filter row, PageHeader),
   * so a list scrolled to a row or a focused field doesn't stop under it; 0 otherwise.
   */
  stick: number
  /** The PageHeader reports its staying strip (usePageStick). */
  setStick: (px: number) => void
  /** Registers an element that takes the page's free height (a list, PageBody); returns the unregister. */
  register: (el: HTMLElement) => () => void
  /**
   * Asks for `px` of height for `el` (or the free height itself) while it holds — a record open beside the list —
   * else the page scrolls as one; returns the release.
   */
  need: (px: number, el?: HTMLElement | null) => () => void
}

export const PageFrameContext = createContext<PageFrame | null>(null)

/** The Page around this component, or null outside one (a list in Storybook, a dialog's own scroll). */
export function usePageFrame(): PageFrame | null {
  return useContext(PageFrameContext)
}

/**
 * How a box takes the page's free height. `list` — a list (VirtualList, PageBody): while the page scrolls as one it
 * has its natural height and follows the page's scroll. `bounded` — a box that must keep its own scroll (a kanban:
 * columns side by side, each scrolling): it asks for BOUNDED_MIN_PX (columns showing a card or two are of no use),
 * and while the page scrolls as one it is as tall as the page's visible height less the page's padding under it, so
 * scrolled to the end, it fills the screen. `own` — a box with its own fixed height (a list inside a card): never the
 * page's region, never follows it.
 */
export type PageFillMode = 'list' | 'bounded' | 'own'

/** The lowest a bounded box (a kanban) stays in place: 1366×768 left the columns ~250px — a card or two. */
export const BOUNDED_MIN_PX = 440

/**
 * For a component that takes the page's free height: the ref for its box, the page scroller to use instead of its
 * own while the page scrolls as one (null otherwise, and always for `bounded` / `own`), and the style a `bounded`
 * box takes then.
 */
export function usePageFill(mode: PageFillMode = 'list'): {
  ref: RefCallback<HTMLElement>
  scroller: HTMLElement | null
  fixed: number
  /** The header strip over the page's scroll (PageFrame.stick): a list scrolled to a row stops under it. */
  stick: number
  style: CSSProperties | undefined
} {
  const own = mode === 'own'
  const frame = usePageFrame()
  const [el, setEl] = useState<HTMLElement | null>(null)
  const ref = useCallback((node: HTMLElement | null) => setEl(node), [])
  const register = frame?.register
  useLayoutEffect(() => {
    if (!el || own || !register) return
    return register(el)
  }, [el, own, register])
  const need = frame?.need
  useLayoutEffect(() => {
    if (!el || mode !== 'bounded' || !need) return
    return need(BOUNDED_MIN_PX, el)
  }, [el, mode, need])
  const inPage = !!frame?.whole && !own && !!el && !!frame.scroller?.contains(el)
  return {
    ref,
    scroller: inPage && mode === 'list' ? frame.scroller : null,
    fixed: frame?.fixed ?? 0,
    stick: inPage ? frame.stick : 0,
    style:
      inPage && mode === 'bounded'
        ? { height: Math.max(0, frame.viewport - frame.below) }
        : undefined
  }
}
