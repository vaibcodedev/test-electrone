import { useEffect, useMemo, useState } from 'react'
import { CHART_ENTER_MS, EASE_SOFT_CHART, reducedMotion } from '@/lib/motion/motion'

export interface ChartMotion {
  isAnimationActive: boolean
  animationDuration: number
  animationEasing: typeof EASE_SOFT_CHART
  onAnimationEnd: () => void
}

/**
 * Animation props for a chart's marks (spread on every `Bar`): they grow in once, when the chart first shows, on the
 * house curve; after that a refetch, a period switch or a hidden series changes the bars at once — never a replay
 * from zero. «Reduce motion» — no animation at all (recharts' own check is CSS-only, docs/design-system.md §13).
 * A chart whose bars never animate (all zero) still turns it off, after twice the entry time.
 */
export function useChartMotion(): ChartMotion {
  const [active, setActive] = useState(() => !reducedMotion())
  useEffect(() => {
    if (!active) return
    const t = window.setTimeout(() => setActive(false), CHART_ENTER_MS * 2)
    return (): void => window.clearTimeout(t)
  }, [active])
  return useMemo(
    () => ({
      isAnimationActive: active,
      animationDuration: CHART_ENTER_MS,
      animationEasing: EASE_SOFT_CHART,
      onAnimationEnd: (): void => setActive(false)
    }),
    [active]
  )
}
