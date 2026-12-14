import { EASE_SOFT, reducedMotion } from './motion'

/**
 * When a skeleton shows and how long it stays (docs/design-system.md §11 «Завантаження та скелетони»): the one place
 * for these numbers. Local reads mostly answer in 50–300 ms, and a skeleton painted for a frame or two and replaced at
 * once reads as a blink. So a skeleton takes its place unseen, comes in softly only if the load drags on, and once
 * seen stays its minimum; the content that replaces a seen skeleton fades in. The fade-in of the skeleton itself is
 * the CSS token `--animate-skeleton-in` (globals.css).
 */

/** How long a skeleton stays unseen: a load that ends sooner shows its content without any skeleton frame. */
export const SKELETON_DELAY = 150

/**
 * The route skeleton (the Suspense fallback of a page chunk) waits longer: React holds the content of a boundary that
 * showed its fallback for 300 ms after it (FALLBACK_THROTTLE_MS), so a 150 ms wait flashed it on a chunk that came
 * at once.
 */
export const ROUTE_SKELETON_DELAY = 350

/** A skeleton once seen stays at least this long (counted from the first one of a run), so it never just blinks. */
export const SKELETON_MIN_SHOW = 350

/** A skeleton that takes over from one on screen (or gone less than this ago) shows at once: the same run. */
export const SKELETON_HANDOFF = 100

/** The content that replaces a seen skeleton fades in (opacity only, nothing moves). */
export const CONTENT_FADE = 120

/** Skeletons on screen now; when the last one left; whether the run on screen is younger than SKELETON_MIN_SHOW. */
let shown = 0
let leftAt = Number.NEGATIVE_INFINITY
let young = false
let youngTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

const emit = (): void => listeners.forEach((l) => l())

/** A skeleton is painted now or was a moment ago: the next one is the same run and shows at once. */
export function skeletonOnScreen(): boolean {
  return shown > 0 || performance.now() - leftAt < SKELETON_HANDOFF
}

/**
 * Counts a skeleton as seen until the returned function is called. The first of a run starts its minimum: until it
 * passes, `skeletonYoung()` is true and the content waiting for it (useDelayedSkeleton, a route chunk) holds.
 */
export function markSkeletonShown(): () => void {
  if (!skeletonOnScreen()) {
    young = true
    clearTimeout(youngTimer)
    youngTimer = setTimeout(() => {
      young = false
      emit()
    }, SKELETON_MIN_SHOW)
    emit()
  }
  shown++
  let done = false
  return () => {
    if (done) return
    done = true
    shown--
    if (!shown) leftAt = performance.now()
  }
}

/** The skeletons on screen were seen for less than SKELETON_MIN_SHOW: ready content waits for them. */
export const skeletonYoung = (): boolean => young

/** `useSyncExternalStore` subscription to `skeletonYoung`. */
export function subscribeSkeletons(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Resolves once no seen skeleton is younger than its minimum (at once when none is). */
export function skeletonsSettled(): Promise<void> {
  if (!young) return Promise.resolve()
  return new Promise((resolve) => {
    const off = subscribeSkeletons(() => {
      if (young) return
      off()
      resolve()
    })
  })
}

/**
 * Whether a skeleton gate shows the skeleton: while loading, and after it while the skeleton it shows (seen) is
 * younger than its minimum. `held` — what it showed last time: content once shown never turns back into a skeleton
 * because some other skeleton is young.
 */
export const gateShowsSkeleton = (loading: boolean, held: boolean, isYoung: boolean): boolean =>
  loading || (held && isYoung)

/** How a skeleton comes in: unseen until its delay passes, then with the fade — or at once (a run on screen). */
export type RevealState = 'hidden' | 'fading' | 'shown'

/** The state a skeleton mounts in: at once without the fade when it continues a run on screen or has no delay. */
export const initialReveal = (delay: number): RevealState =>
  delay <= 0 || skeletonOnScreen() ? 'shown' : 'hidden'

/** What it turns into when its delay passes: no fade with «reduce motion». */
export const revealAfterDelay = (reduced: boolean): RevealState => (reduced ? 'shown' : 'fading')

/**
 * The content that replaced a seen skeleton fades in: `box` held the skeleton and now holds the content. Called a
 * microtask after the skeleton left, when whatever took its place has mounted: a skeleton that took over (the page's
 * own after the route's) is the same run and is not faded again.
 */
export function revealContent(box: HTMLElement): void {
  queueMicrotask(() => {
    if (!box.isConnected || reducedMotion()) return
    if (box.querySelector('[data-skeleton="shown"], [data-skeleton="fading"]')) return
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CONTENT_FADE, easing: EASE_SOFT })
  })
}
