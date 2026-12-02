/** Up to this many items a bar draws a segment per item; a longer list gets one bar (docs/design-system.md → Прогресс). */
export const SEGMENTS_MAX = 12

/** Indicator colour of each SegmentBar tone. */
export const SEGMENT_FILL = {
  lime: '*:data-[slot=progress-indicator]:bg-chart-1',
  ink: '*:data-[slot=progress-indicator]:bg-lime-foreground',
  'on-ink': '*:data-[slot=progress-indicator]:bg-ink-accent'
} as const

/**
 * How many of `count` segments are filled. Whole segments only: a fractional fill left a lime sliver at the start of
 * the next segment. Any progress shows at least one segment; it's full only when everything is done.
 */
export function filledSegments(value: number, ratio: number, count: number): number {
  if (value <= 0) return 0
  if (ratio >= 1) return count
  return Math.min(count - 1, Math.max(1, Math.round(ratio * count)))
}
