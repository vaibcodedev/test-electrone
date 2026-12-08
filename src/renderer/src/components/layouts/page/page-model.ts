/**
 * When a page scrolls as one area: its header (tiles, filters, forms, banners) and the list under it don't fit
 * the page's height together. Then the list follows the page's scroll instead of its own: one scroll, not two.
 */

/** The list never gets less than this before the whole page scrolls instead (two or three rows, a row of tiles). */
export const PAGE_LIST_MIN_PX = 240
/** …nor less than this share of the page's height (a tall window keeps a proportionally tall list). */
export const PAGE_LIST_MIN_SHARE = 0.4
/** Back to «header in place» only with this much spare room: a pixel of rounding must not flip the page. */
export const PAGE_FIT_SLACK_PX = 8

/**
 * Whether the page scrolls as one. `viewport` — the page's visible height; `fixed` — everything but the list
 * region (header, banners, paddings); `wasWhole` — the current mode, for the slack; `need` — what the region's
 * content asks for besides (a record open beside the list: its pane must show more than its title).
 */
export function scrollsWhole(
  viewport: number,
  fixed: number,
  wasWhole: boolean,
  need = 0
): boolean {
  if (viewport <= 0) return wasWhole
  const min =
    Math.max(PAGE_LIST_MIN_PX, viewport * PAGE_LIST_MIN_SHARE, need) +
    (wasWhole ? PAGE_FIT_SLACK_PX : 0)
  return viewport - fixed < min
}

/**
 * The region that takes the page's free height: the outermost registered one inside the page (a PageBody holding a
 * list wins over the list), the first in document order. Lists rendered into a portal (dialogs) are not the page's.
 */
export function pickRegion(scroller: Element, regions: Iterable<Element>): Element | null {
  const inside = [...regions].filter((el) => el.isConnected && scroller.contains(el))
  const outer = inside.filter((el) => !inside.some((other) => other !== el && other.contains(el)))
  outer.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  return outer[0] ?? null
}
