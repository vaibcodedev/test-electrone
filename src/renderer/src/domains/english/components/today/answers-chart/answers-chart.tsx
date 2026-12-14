import type { ReactElement } from 'react'
import { parseISO } from 'date-fns'
import { Bar, BarChart, XAxis } from 'recharts'
import type { EnglishStats } from '@shared/domain/english'
import { fmtDayFull } from '@/lib/format/format'
import { BAR, X_AXIS } from '@/lib/ui/chart-axis'
import { useChartMotion } from '@/hooks/ui/use-chart-motion'
import { ChartCardTable } from '@/components/common/data/chart-card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { barsConfig, days } from '../../../model/today'

/** «2026-12-08» → «8». */
const dayOfMonth = (day: unknown): string => String(Number(String(day).slice(8)))

/** Answers per day: single series, exact numbers on hover, today's tick bold (docs/design-system.md → Графіки). */
export function AnswersChart({ data }: { data: EnglishStats['days'] }): ReactElement {
  const motion = useChartMotion()
  const today = data.at(-1)?.day
  const rows = data.map((d) => ({
    ...d,
    label: `${fmtDayFull(parseISO(d.day).getTime())}: нових ${d.newWords}, правильно ${d.correct}`
  }))
  const total = data.reduce((sum, d) => sum + d.answers, 0)
  return (
    <>
      <ChartContainer config={barsConfig} className="aspect-auto h-16 w-full">
        <BarChart
          role="img"
          aria-label={`Відповідей за ${days(data.length)}: ${total}, стовпчики за днями`}
          data={rows}
          margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={2}
        >
          <XAxis
            dataKey="day"
            interval="preserveEnd"
            minTickGap={4}
            {...X_AXIS}
            axisLine={{ stroke: 'var(--border)' }}
            tickMargin={4}
            height={20}
            // Recharts measures this text to decide which days fit: without it the whole «2026-12-08» was measured
            // and a week showed three labels of seven.
            tickFormatter={dayOfMonth}
            tick={({ x, y, payload }) => (
              <text
                x={x}
                y={y}
                dy="0.71em"
                textAnchor="middle"
                fill={payload.value === today ? 'var(--foreground)' : 'var(--muted-foreground)'}
                fontWeight={payload.value === today ? 600 : 400}
              >
                {dayOfMonth(payload.value)}
              </text>
            )}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
              />
            }
          />
          <Bar dataKey="answers" fill="var(--color-answers)" {...BAR} maxBarSize={18} {...motion} />
        </BarChart>
      </ChartContainer>
      <ChartCardTable
        caption="Відповіді за днями"
        data={{
          slot: 'День',
          columns: ['Відповідей', 'Нових слів', 'Правильно'],
          rows: data.map((d) => ({
            label: fmtDayFull(parseISO(d.day).getTime()),
            cells: [d.answers, d.newWords, d.correct].map(String)
          }))
        }}
      />
    </>
  )
}
