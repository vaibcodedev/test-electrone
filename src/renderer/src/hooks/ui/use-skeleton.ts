import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { reducedMotion } from '@/lib/motion/motion'
import {
  SKELETON_DELAY,
  gateShowsSkeleton,
  initialReveal,
  markSkeletonShown,
  revealAfterDelay,
  revealContent,
  skeletonYoung,
  subscribeSkeletons,
  type RevealState
} from '@/lib/motion/skeleton-timing'

/**
 * True inside a skeleton that comes in as a whole (SkeletonReveal: a page, a list, a card stub): the Skeleton bars in
 * it show with it and keep no timer of their own.
 */
export const SkeletonRevealContext = createContext(false)

/**
 * Whether the page shows its skeleton for a load (docs/design-system.md §11): while `loading`, and once the skeleton
 * was seen, until it has stayed SKELETON_MIN_SHOW — the data that came 50 ms after it waits the rest, so the skeleton
 * doesn't blink. A load that ends before the skeleton is seen gives way to the content at once.
 * `if (useDelayedSkeleton(isLoading)) return <PageSkeleton />`: call it before any early return.
 */
export function useDelayedSkeleton(loading: boolean): boolean {
  const young = useSyncExternalStore(subscribeSkeletons, skeletonYoung)
  const [held, setHeld] = useState(loading)
  const show = gateShowsSkeleton(loading, held, young)
  // Adjusting state while rendering (not in an effect): the frame the data comes in already decides.
  if (show !== held) setHeld(show)
  return show
}

export interface SkeletonRevealProps {
  /** How it comes in now (`data-skeleton` of the root). */
  state: RevealState
  /** Inside another SkeletonReveal: it comes in with that one (no `data-skeleton` of its own). */
  nested: boolean
  /** For the root: the box it sits in fades the content in when it leaves. */
  ref: (el: HTMLElement | null) => void
}

/**
 * A skeleton taking its place unseen and coming in after `delay` with a short fade, or at once when it continues a
 * skeleton on screen. While seen it counts in the run (markSkeletonShown); when it leaves, the content in its box
 * fades in. `nested` — inside another SkeletonReveal: shown with it, no timer of its own. `fadeBox: false` — a single bar
 * (Skeleton): it counts in the run, but its box (a line of text, a tile) is not faded.
 */
export function useSkeletonReveal(delay = SKELETON_DELAY, fadeBox = true): SkeletonRevealProps {
  const nested = useContext(SkeletonRevealContext)
  const [state, setState] = useState<RevealState>(() => (nested ? 'shown' : initialReveal(delay)))
  const box = useRef<HTMLElement | null>(null)
  const seen = state !== 'hidden'

  useEffect(() => {
    if (seen) return
    const t = setTimeout(() => setState(revealAfterDelay(reducedMotion())), delay)
    return () => clearTimeout(t)
  }, [seen, delay])

  // A layout effect: the run is counted in the same commit as the skeleton it takes over from leaves.
  useLayoutEffect(() => {
    if (!seen || nested) return
    const parent = fadeBox ? box.current : null
    const done = markSkeletonShown()
    return () => {
      done()
      if (parent) revealContent(parent)
    }
  }, [seen, nested, fadeBox])

  const ref = useCallback((el: HTMLElement | null) => {
    if (el) box.current = el.parentElement
  }, [])
  return { state, nested, ref }
}

/**
 * `data` as the screen shows it beside its skeleton (a stub in a card, a line, a row): undefined while the stub stays
 * (useDelayedSkeleton over `data === undefined`), so `x ? content : <Skeleton />` neither blinks nor jumps.
 */
export function useDelayedData<T>(data: T | undefined): T | undefined {
  return useDelayedSkeleton(data === undefined) ? undefined : data
}
