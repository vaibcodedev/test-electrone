import { useMemo, type ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceArea, XAxis, YAxis } from 'recharts'
import { useApi } from '@/api/query'
import { BAR, BAR_GAP, GRID, X_AXIS, Y_AXIS, compactTick } from '@/lib/ui/chart-axis'
import { IN_CURRENCY } from '@/lib/format/base-money'
import { monthShort } from '@/lib/format/month'
import { ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { ChartCard, ChartCardSkeleton, useChartSeries } from '@/components/common/data/chart-card'
import { useChartMotion } from '@/hooks/ui/use-chart-motion'
import { useDelayedData } from '@/hooks/ui/use-skeleton'
import { CardState } from '../../card-state'
import {
  SERIES,
  hasMoney,
  windowLabel,
  yearConfig,
  yearRows,
  yearTable,
  type YearRow
} from './year-chart-model'
import { YearChartTooltipRow } from './year-chart-tooltip-row'

const TITLE = 'Доходи й витрати за рік'
const HELP =
  'Доходи — після комісій платформ, витрати — усі, включно з конектами й комісіями за виведення. Кожна сума — ' +
  'за курсом дня своєї операції; сума, курсу якої ще немає, у стовпчик не входить і названа в підказці місяця.'

/**
 * 12 months, two series (ChartCard: the legend toggles them). The month picked in MonthSwitcher stands on a light
 * band with its tick bold. Every currency in one base currency, each amount at the rate of its day (convert.ts):
 * the axis is compact without the currency sign (the meta line names it once), the tooltip and the hidden table
 * keep the exact sums, «≈» where converted, the breakdown by currency and what still waits for its rate.
 */
export function YearChart({ month }: { month: string }): ReactElement {
  const data = useDelayedData(useApi('finance', 'overview').data)
  const series = useChartSeries(SERIES)
  const motion = useChartMotion()
  // The same array between refetches of the same numbers: recharts doesn't redraw what hasn't changed.
  const rows = useMemo(() => (data ? yearRows(data.months) : []), [data])

  // Shaped like the card (title, meta, plot, legend), so nothing jumps when the data arrives.
  if (!data) return <ChartCardSkeleton legend />
  const currency = data.months[0]?.inBase.income.base ?? 'UAH'
  const empty = !hasMoney(rows)
  const selected = rows.some((r) => r.key === month) ? month : null

  return (
    <ChartCard
      heading
      title={TITLE}
      meta={`${windowLabel(rows)} · ${IN_CURRENCY[currency]}`}
      help={HELP}
      config={yearConfig}
      series={series}
      summary={`${TITLE}: стовпчики за ${rows.length} місяців, ${IN_CURRENCY[currency]}`}
      table={yearTable(rows)}
      empty={
        empty && (
          <CardState
            illustration="wallet"
            text="Графік з’явиться після першого доходу або витрати"
          />
        )
      }
    >
      {(a11y) => (
        <BarChart
          {...a11y}
          data={rows}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          barGap={BAR_GAP}
        >
          <CartesianGrid {...GRID} />
          {selected && (
            <ReferenceArea
              x1={selected}
              x2={selected}
              fill="var(--foreground)"
              fillOpacity={0.05}
              strokeWidth={0}
              radius={8}
              ifOverflow="hidden"
            />
          )}
          <XAxis
            {...X_AXIS}
            dataKey="key"
            // Every month signed (3-letter ticks fit even at 960): recharts would otherwise hide every second one,
            // and with it possibly the bold selected month. tickFormatter too: recharts measures it (ui.md).
            interval={0}
            tickFormatter={(v: string) => monthShort(v)}
            tick={({ x, y, payload }) => {
              const on = payload.value === selected
              return (
                <text
                  x={x}
                  y={y}
                  dy="0.71em"
                  textAnchor="middle"
                  fill={on ? 'var(--foreground)' : 'var(--muted-foreground)'}
                  fontWeight={on ? 600 : 400}
                >
                  {monthShort(String(payload.value))}
                </text>
              )
            }}
          />
          <YAxis {...Y_AXIS} tickFormatter={compactTick} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  (payload?.[0]?.payload as YearRow | undefined)?.full ?? ''
                }
                formatter={(_, name, item) => {
                  const key = name as (typeof SERIES)[number]
                  const row = item.payload as YearRow
                  return (
                    <YearChartTooltipRow
                      label={yearConfig[key].label}
                      color={yearConfig[key].color}
                      money={row.money[key]}
                    />
                  )
                }}
              />
            }
          />
          {SERIES.map((key) => (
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
