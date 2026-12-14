import type { DropAnimation, Modifier } from '@dnd-kit/core'

/**
 * Motion that runs from JS (Web Animations, dnd-kit) — docs/design-system.md §13 «Движение». The CSS rule for
 * «reduce motion» in globals.css reaches CSS animations and transitions only: `element.animate()` and dnd-kit's
 * drop animation ignore it, so every JS animation asks `reducedMotion()` itself.
 */

/** `--ease-soft` of globals.css, for APIs that take an easing string. */
export const EASE_SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)'

/** The same curve in the spelling recharts' `animationEasing` takes (no spaces). */
export const EASE_SOFT_CHART = 'cubic-bezier(0.22,1,0.36,1)' as const

/** A chart's marks growing in when it first shows (useChartMotion). */
export const CHART_ENTER_MS = 300

export const reducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * How long a closing side panel (record pane, AI chat) stays for its exit motion (`--animate-pane-out`, 0.16s)
 * before it goes; nothing to wait for when motion is reduced.
 */
export const paneExitMs = (): number => (reducedMotion() ? 0 : 160)

/** Neighbours of a dragged item make room on the house curve (dnd-kit's default was 250ms `ease`). */
export const SORTABLE_TRANSITION = { duration: 200, easing: EASE_SOFT } as const

/**
 * Keeps an item dragged in place (no DragOverlay) inside the visible part of its scroll container. A transformed
 * item past the bottom made the content taller, auto-scroll followed it, and the page scrolled on into emptiness.
 */
const restrictToScrollport: Modifier = ({
  transform,
  draggingNodeRect,
  scrollableAncestorRects
}) => {
  const box = scrollableAncestorRects[0]
  if (!draggingNodeRect || !box) return transform
  const y = Math.min(
    Math.max(transform.y, box.top - draggingNodeRect.top),
    box.bottom - draggingNodeRect.bottom
  )
  const x = Math.min(
    Math.max(transform.x, box.left - draggingNodeRect.left),
    box.right - draggingNodeRect.right
  )
  return { ...transform, x, y }
}

/** A vertical list moves only up and down: the row never drifts sideways out of its column. */
const lockToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 })

/**
 * `modifiers` of a DndContext whose items move in place (checklist items, job boards). Pair with
 * `CSS.Translate` on the item: `CSS.Transform` also scales it to the row it passes, and rows of other heights
 * stretched and squeezed it.
 */
export const SORTABLE_LIST: Modifier[] = [lockToVerticalAxis, restrictToScrollport]
/** The same for a grid of tiles (a moodboard): both axes, inside the scroll container. */
export const SORTABLE_GRID: Modifier[] = [restrictToScrollport]

/**
 * The dragged copy (DragOverlay) settling into its place after the drop; none with reduced motion (dnd-kit plays
 * it through `element.animate`, which the CSS rule doesn't reach). Pass the result, not the function:
 * `<DragOverlay dropAnimation={dropAnimation()}>`.
 */
export function dropAnimation(): DropAnimation | null {
  return reducedMotion() ? null : { duration: 160, easing: EASE_SOFT }
}
