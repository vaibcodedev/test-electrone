export type StatTone = 'surface' | 'ink' | 'lime'

/** Secondary text colour on each tile background. */
export const MUTED: Record<StatTone, string> = {
  surface: 'text-muted-foreground',
  ink: 'text-ink-muted',
  lime: 'text-lime-foreground/85'
}

/** A warning beside a compact tile's label: the full words («2 прострочені») and the short form («2») for a narrow tile. */
export interface StatBadge {
  text: string
  short: string
}

/**
 * A summary row that gives its height to a record open beside the list on a short window (Борги: at 768 the tiles
 * pushed the record over the page). On a taller one it stays: the list under it doesn't jump when a record opens.
 */
export const SHORT_WINDOW_HIDDEN = '[@media(max-height:52rem)]:hidden'
