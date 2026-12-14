import { useMemo, type ReactElement } from 'react'
import { addDays, parseISO } from 'date-fns'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { fmtDayShort, fmtNumber, fmtWeekRange, plural } from '@/lib/format/format'
import { BAR, BAR_GAP, GRID, X_AXIS, Y_AXIS } from '@/lib/ui/chart-axis'
import { ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { ChartCard, useChartSeries } from '@/components/common/data/chart-card'
import { useChartMotion } from '@/hooks/ui/use-chart-motion'

/** One week of counts: `week` — the ISO day its week starts. */
export type WeekRow<K extends string> = { week: string } & Record<K, number>

/**
 * Counts by week in a ChartCard (job search and freelance stats): a short date under each week, the week's range and
 * every series in the tooltip, the legend toggling the series. Weeks with nothing draw no bar — the grid's baseline
 * and the ticks keep the slots.
 */
export function WeeklyChart<K extends string>({
  title,
  meta,
  config,
  keys,
  weeks,
  className
}: {
  title: string
  meta: string
  /** Labels and colours of the series (`chart-*` tokens). */
  config: Record<K, { label: string; color: string }>
  /** The series in the order of the bars; a constant array. */
  keys: readonly K[]
  weeks: WeekRow<K>[]
  className?: string
}): ReactElement {
  const series = useChartSeries(keys)
  const motion = useChartMotion()
  const rows = useMemo(
    () =>
      weeks.map((w) => {
        const start = parseISO(w.week)
        return { ...w, tick: fmtDayShort(start), range: fmtWeekRange(start, addDays(start, 6)) }
      }),
    [weeks]
  )
  const labels = keys.map((k) => config[k].label)
  return (
    <ChartCard
      title={title}
      meta={meta}
      config={config as ChartConfig}
      series={keys.length > 1 ? series : undefined}
      height="sm"
      className={className}
      summary={`${title}: ${labels.join(' і ').toLowerCase()}, ${rows.length} ${plural(rows.length, ['тиждень', 'тижні', 'тижнів'])}`}
      table={{
        slot: 'Тиждень',
        columns: labels,
        rows: rows.map((r) => ({
          label: r.range,
          cells: keys.map((k) => fmtNumber(r[k]))
        }))
      }}
    >
      {(a11y) => (
        <BarChart
          {...a11y}
          data={rows}
          margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
          barGap={BAR_GAP}
        >
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} dataKey="tick" minTickGap={16} />
          <YAxis {...Y_AXIS} allowDecimals={false} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                indicator="line"
                labelFormatter={(_, payload) => String(payload?.[0]?.payload?.range ?? '')}
              />
            }
          />
          {keys.map((key) => (
            <Bar
              key={key}
              dataKey={key}
              name={key}
              fill={`var(--color-${key})`}
              hide={series.isHidden(key)}
              {...BAR}
              {...motion}
            />
          ))}
        </BarChart>
      )}
    </ChartCard>
  )
}
