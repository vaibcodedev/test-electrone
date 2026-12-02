import type { ReactElement } from 'react'
import type { WeekMetric } from '@shared/domain/review'
import { MiniBars, hasTrend } from '@/components/common/data/mini-bars'
import { fmtValue } from '../model/metrics'
import type { MetricTrend as Trend } from '../model/series'

/** Mini-graph of a metric over the last weeks; with fewer than two non-empty weeks there is no trend to draw. */
export function MetricTrend({ m, trend }: { m: WeekMetric; trend: Trend }): ReactElement {
  if (!hasTrend(trend.points))
    return <span className="text-meta text-muted-foreground">Мало даних для динаміки</span>
  return (
    <MiniBars
      points={trend.points}
      active={trend.active}
      format={(v) => fmtValue(m, v, true)}
      summary={trend.summary}
    />
  )
}
