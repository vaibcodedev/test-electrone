/**
 * The picture of a `layout="media"` card (docs/design-system.md §10 «Картка запису» → Медіа): the frame's
 * proportions and the plate of the buttons laid over it.
 */

/** Frame proportions: 16/10 — screenshots of pages and components, 4/3 — the gallery, video — moodboard mosaics. */
export const FRAME_ASPECT = {
  '16/10': 'aspect-16/10',
  '4/3': 'aspect-4/3',
  video: 'aspect-video'
} as const

export type FrameAspect = keyof typeof FRAME_ASPECT

/**
 * A button over a picture: an opaque card plate with a shadow (a ghost button vanished on a busy screenshot) and a
 * state layer on hover and while its menu is open. Card tokens, not `foreground`: an ink card remaps that one.
 */
export const OVERLAY_BUTTON =
  'size-8 bg-card text-card-foreground shadow-sm hover:bg-[color-mix(in_oklab,var(--card),var(--card-foreground)_9%)] hover:text-card-foreground aria-expanded:bg-[color-mix(in_oklab,var(--card),var(--card-foreground)_9%)] aria-expanded:text-card-foreground'
