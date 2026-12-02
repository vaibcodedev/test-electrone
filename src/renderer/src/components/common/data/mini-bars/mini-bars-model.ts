export interface MiniBarsPoint {
  /** Tooltip heading, e.g. a week range. */
  label: string
  value: number
}

/** Fewer than two non-empty points is no trend: the caller shows a quiet text instead. */
export function hasTrend(points: MiniBarsPoint[]): boolean {
  return points.filter((p) => p.value > 0).length >= 2
}
