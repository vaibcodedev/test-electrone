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
