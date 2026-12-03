import type { ReactElement } from 'react'
import type { WeekMetric } from '@shared/domain/review'
import { MiniBars, hasTrend } from '@/components/common/data/mini-bars'
import { fmtValue } from '../../model/metrics'
import type { MetricTrend as Trend } from '../../model/series'

/** Mini-graph of a metric over the last weeks; with fewer than two non-empty weeks there is no trend to draw. */
export function MetricTrend({ m, trend }: { m: WeekMetric; trend: Trend }): ReactElement | null {
  if (!hasTrend(trend.points)) return null
  return (
    <MiniBars
      points={trend.points}
      active={trend.active}
      format={(v) => fmtValue(m, v, true)}
      summary={trend.summary}
    />
  )
}
