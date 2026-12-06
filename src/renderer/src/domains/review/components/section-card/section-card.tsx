import type { ReactElement } from 'react'
import type { WeekSection, WeekSeries } from '@shared/domain/review'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasTrend } from '@/components/common/data/mini-bars'
import { fmtValue, keepHyphenated, metricLayout } from '../../model/metrics'
import { metricTrend } from '../../model/series'
import { Delta } from '../delta'
import { MetricTrend } from '../metric-trend'

export function SectionCard({
  section,
  wide,
  series,
  week
}: {
  section: WeekSection
  wide: boolean
  /** Weekly numbers for the mini-graphs; missing while loading or when they failed. */
  series?: WeekSeries
  week?: string
}): ReactElement {
  const layout = metricLayout(section.metrics.length)
  const trends = section.metrics.map((m) => metricTrend(m, series, week ?? ''))
  // Every metric has a series but none has two weeks with data yet: say it once instead of on every tile.
  const noTrendYet = trends.some(Boolean) && !trends.some((t) => t && hasTrend(t.points))
  return (
    // The sections grid is one column on a narrow page: the wide span only where there are two.
    <Card className={cn(wide && '@xl/page-grid:col-span-2')}>
      <CardHeader>
        <CardTitle>{section.title}</CardTitle>
      </CardHeader>
      <CardContent className="@container">
        <div className={cn('grid gap-3', layout.grid)}>
          {section.metrics.map((m, i) => {
            const trend = trends[i]
            return (
              <div
                key={m.key}
                className={cn('flex flex-col gap-1.5 rounded-2xl bg-card p-3', layout.tile(i))}
              >
                {/* Two label lines and a fixed delta slot: numbers of neighbouring tiles stay on one line. */}
                <span className="line-clamp-2 min-h-[2lh] text-caption text-muted-foreground">
                  {keepHyphenated(m.label)}
                </span>
                <span
                  className="font-display text-headline leading-[1.1] whitespace-nowrap tabular-nums"
                  title={m.unit === 'minutes' ? fmtValue(m, m.value, true) : undefined}
                >
                  {fmtValue(m, m.value)}
                </span>
                {trend && <MetricTrend m={m} trend={trend} />}
                <div className="mt-auto h-5">
                  {(m.value !== 0 || m.previous !== 0) && <Delta m={m} />}
                </div>
              </div>
            )
          })}
        </div>
        {noTrendYet && (
          <p className="mt-3 text-meta text-muted-foreground">
            Динаміка з’явиться, коли за кілька тижнів набереться більше даних.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
