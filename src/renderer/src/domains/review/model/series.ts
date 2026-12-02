import type { WeekMetric, WeekSeries } from '@shared/domain/review'
import type { MiniBarsPoint } from '@/components/common/data/mini-bars'
import { fmtNumber } from '@/lib/format/format'
import { fmtValue, trendWeeks } from './metrics'
import { weekLabel } from './week'

export interface MetricTrend {
  points: MiniBarsPoint[]
  /** Bar of the week on screen (-1 — it is older than the range). */
  active: number
  summary: string
}

/** The mini-graph of one metric, or undefined when the series has no such metric. */
export function metricTrend(
  m: Pick<WeekMetric, 'key' | 'label' | 'unit'>,
  data: WeekSeries | undefined,
  week: string
): MetricTrend | undefined {
  const values = data?.series[m.key]
  if (!data || !values) return undefined
  const points = values.map((value, i) => ({ label: weekLabel(data.weeks[i]), value }))
  const list = values.map((v) => (m.unit === 'count' ? fmtNumber(v) : fmtValue(m, v, true)))
  return {
    points,
    active: data.weeks.indexOf(week),
    summary: `${m.label}: ${list.join(', ')} за ${trendWeeks(values.length)}`
  }
}
