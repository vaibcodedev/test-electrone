export type StatTone = 'surface' | 'ink' | 'lime'

/** Secondary text colour on each tile background. */
export const MUTED: Record<StatTone, string> = {
  surface: 'text-muted-foreground',
  ink: 'text-ink-muted',
  lime: 'text-lime-foreground/85'
}
