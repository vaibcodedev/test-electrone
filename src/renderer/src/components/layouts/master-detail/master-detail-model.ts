import type { ReactNode } from 'react'

/** How long a switch A → B keeps A on screen while B loads; a record that never arrives (deleted) lets go. */
export const HOLD_MS = 1000
export const NOTHING_HELD = { node: null as ReactNode, open: null as string | null }
/** The record the pane last came in for, and whether it slid in (opened from nothing) or took another's place. */
export const FIRST_ENTRY = { open: null as string | null, animate: true }
/** Every parent is a flex box: auto lets the group stretch / grow into it, negative margins included. */
export const FILL = { width: 'auto', height: 'auto' } as const
/** The narrowest readable list beside a record (one column of tiles, a row with its badges). */
export const LIST_MIN_PX = 240
/** The narrowest record pane: its header row and body still fit; narrower, the aside moves under the body. */
export const DETAIL_MIN_PX = 420
/** The lowest record pane beside the list: its header, a few lines of the body (lower — over the page). */
export const DETAIL_MIN_HEIGHT_PX = 400
/**
 * Below this group width the list and the record don't fit side by side (the list was squeezed to ~110px with the
 * window at 960 and the AI chat open): the record then covers the page instead. +1 — the divider.
 */
export const OVERLAY_BELOW = LIST_MIN_PX + DETAIL_MIN_PX + 1
