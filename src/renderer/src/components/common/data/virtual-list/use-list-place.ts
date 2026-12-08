import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import type { Virtualizer } from '@tanstack/react-virtual'
import {
  SETTLE_MS,
  USER_SCROLL,
  choosePlace,
  listPlaces,
  placeAt,
  type PlaceKind
} from './list-place-model'

/**
 * Keeps a virtual list's reading place across a remount: the record that was first on screen is first again.
 * Two remounts lose it otherwise — «Плитки» turn into the list beside an open record and back after Esc
 * (VirtualCollection: the same `owner`), and a page left for a record page and returned to with «Назад» (a POP
 * navigation). Opened anew (the menu, a link) the list starts at the top. One place per route path; a list with its
 * own bounded scroll (inside a card) passes `enabled` false.
 */
export function useListPlace({
  virtualizer,
  kind,
  owner,
  enabled,
  loaded,
  holds,
  activeKey,
  keyOfRow,
  rowOfKey
}: {
  virtualizer: Virtualizer<HTMLElement, Element>
  kind: PlaceKind
  owner: object | undefined
  enabled: boolean
  /** Records are on screen (not the skeleton): a place whose record is not among them is let go. */
  loaded: boolean
  /**
   * Keep the place while the page settles. false with an open record: the list then brings the record into view
   * itself (useScrollToActive) and holding the old place would fight it.
   */
  holds: boolean
  /** The open record (?open=). */
  activeKey: string | null | undefined
  /** The first record of a row (a grid row holds several). */
  keyOfRow: (row: number) => string | undefined
  /** The row a record is in; -1 — not loaded. */
  rowOfKey: (key: string) => number
}): void {
  const path = useLocation().pathname
  const pop = useNavigationType() === 'POP'
  // The latest of everything, for the unmount (the cleanup sees the first render's closure otherwise).
  const latest = useRef({
    virtualizer,
    keyOfRow,
    rowOfKey,
    path,
    kind,
    owner,
    seen: activeKey ?? null
  })
  useLayoutEffect(() => {
    // The record open last stays known after it closes: the tiles that come back keep it in view.
    const seen = activeKey ?? latest.current.seen
    latest.current = { virtualizer, keyOfRow, rowOfKey, path, kind, owner, seen }
  })
  useLayoutEffect(() => {
    if (!enabled) return
    return () => {
      const l = latest.current
      const v = l.virtualizer
      const place = placeAt(v.scrollOffset ?? 0, v.getVirtualItems(), l.keyOfRow)
      listPlaces.set(l.path, {
        ...listPlaces.get(l.path),
        [l.kind]: place ? { ...place, owner: l.owner ?? null, seen: l.seen } : undefined,
        last: l.kind
      })
    }
  }, [enabled])

  // Once per mount, as soon as the record is loaded; after the virtualizer's own layout effects (called before
  // this hook), so its scroll element is known.
  const restored = useRef(false)
  const stopHold = useRef<(() => void) | null>(null)
  useLayoutEffect(() => () => stopHold.current?.(), [])
  useLayoutEffect(() => {
    if (!enabled || restored.current) return
    const choice = choosePlace(
      listPlaces.get(path),
      kind,
      (p) => pop || (!!owner && p.owner === owner)
    )
    if (!choice) {
      restored.current = true
      return
    }
    if (!loaded) return
    restored.current = true
    // Resolved anew on every frame from the latest render: a grid counts its columns only after its first layout
    // (3 at first, then 4 at 1440), and the rows of the first pass were not the rows on screen.
    const target = (): number | undefined => {
      const { virtualizer: v, rowOfKey: rowOf } = latest.current
      const startOf = (row: number): number | undefined =>
        row < 0 ? undefined : v.getOffsetForIndex(row, 'start')?.[0]
      // The offset inside the row only when the rows are the same kind (a tile row is taller than a list row).
      let start = startOf(rowOf(choice.place.key))
      let offset = choice.exact ? choice.place.offset : 0
      if (start === undefined) return undefined
      // The record last looked at in the other kind of rows: kept in view, or the tiles start from it.
      const shown = choice.mustShow === null ? -1 : rowOf(choice.mustShow)
      const at = startOf(shown)
      if (at !== undefined) {
        // From the box itself: a new virtualizer has not measured it on its first pass.
        const box = v.scrollElement
        const height = box instanceof HTMLElement ? box.clientHeight : (v.scrollRect?.height ?? 0)
        const size = v.measurementsCache[shown]?.size ?? 0
        if (at < start + offset || at + size > start + offset + height) {
          start = at
          offset = 0
        }
      }
      return start + offset
    }
    if (rowOfKey(choice.place.key) < 0) return
    // Held for a moment: the rows get measured, and a list following the page's scroll learns its margin only
    // when the header above it settles (tiles with sums load after the list). Any move of the person's own ends it.
    let frame = 0
    const until = performance.now() + SETTLE_MS
    const stop = (): void => {
      cancelAnimationFrame(frame)
      for (const e of USER_SCROLL) window.removeEventListener(e, stop, true)
    }
    const hold = (): void => {
      const v = latest.current.virtualizer
      const to = target()
      if (to !== undefined && Math.abs((v.scrollOffset ?? 0) - to) > 1) v.scrollToOffset(to)
      if (performance.now() < until) frame = requestAnimationFrame(hold)
      else stop()
    }
    if (!holds) {
      const to = target()
      if (to !== undefined) latest.current.virtualizer.scrollToOffset(to)
      return
    }
    for (const e of USER_SCROLL) window.addEventListener(e, stop, true)
    stopHold.current = stop
    hold()
  })
}
