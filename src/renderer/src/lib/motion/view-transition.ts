import { flushSync } from 'react-dom'
import { reducedMotion } from './motion'

/** Element-scoped View Transitions (Chromium 147+); TypeScript's DOM lib has only the document's. */
type Scopable = Element & {
  startViewTransition?: (update: () => void) => ViewTransition
}

/**
 * Runs a React state change as one same-document View Transition: the browser snapshots the page, the change
 * is committed synchronously (flushSync — layout effects included, so measured layouts like useWrapGrid settle
 * in the same frame), and the old and new states are blended, elements with a `view-transition-name` gliding
 * to their new place. A reflow that would make a grid jump (a list unfolding beside it) becomes one smooth move.
 *
 * `scope` — an element to transition alone (`element.startViewTransition`): the rest of the window stays
 * interactive and isn't snapshotted, so a panel closing in one corner doesn't freeze the title bar or a toast.
 * Without the API, or with reduced motion, the change just happens.
 */
export function withViewTransition(update: () => void, scope?: Element | null): void {
  if (reducedMotion()) {
    update()
    return
  }
  const run = (): void => flushSync(update)
  const el = scope as Scopable | null | undefined
  if (el) {
    if (typeof el.startViewTransition === 'function' && el.isConnected) {
      // A second call on the same scope skips the first one and rejects its `ready`: not an error.
      el.startViewTransition(run).ready.catch(() => undefined)
    } else update()
    return
  }
  if (typeof document.startViewTransition !== 'function') {
    update()
    return
  }
  document.startViewTransition(run)
}
