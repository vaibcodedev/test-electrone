import type { ReactElement } from 'react'
import { Bar, BarChart, Cell } from 'recharts'
import { cn } from '@/lib/utils'
import { CHART_RADIUS } from '@/lib/ui/chart-axis'
import { useChartMotion } from '@/hooks/ui/use-chart-motion'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'

import type { MiniBarsPoint } from './mini-bars-model'

/** The emphasised week in the series hue, the rest in the validated grey (both ≥3:1 to the card, dataviz «emphasis»). */
const config = {
  value: { label: 'Значення', color: 'var(--chart-1)' },
  rest: { label: 'Інші тижні', color: 'var(--chart-5)' }
} satisfies ChartConfig

/**
 * A tiny bar chart for a trend next to a number (dataviz skill: one series → one hue, no legend, no axes; the
 * emphasised bar in the series hue, the rest grey — not a faded hue, which fell under 3:1 —; exact values on hover and in `summary` for assistive technology).
 */
export function MiniBars({
  points,
  active = points.length - 1,
  format = String,
  summary,
  className
}: {
  points: MiniBarsPoint[]
  /** Index of the emphasised bar (the week on screen). */
  active?: number
  format?: (value: number) => string
  /** Text read by screen readers, e.g. «Завдання: 12, 9, 14 за 8 тижнів». */
  summary: string
  className?: string
}): ReactElement {
  const motion = useChartMotion()
  return (
    <ChartContainer
      config={config}
      role="img"
      aria-label={summary}
      initialDimension={{ width: 120, height: 32 }}
      className={cn('aspect-auto h-8 w-full justify-start', className)}
    >
      <BarChart
        data={points}
        margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
        barCategoryGap={3}
        accessibilityLayer={false}
      >
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              hideIndicator
              labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
              formatter={(v) => <span className="tabular-nums">{format(Number(v))}</span>}
            />
          }
        />
        {/* A zero week keeps a 1px stub so the baseline of eight slots stays readable. */}
        <Bar
          dataKey="value"
          radius={[CHART_RADIUS, CHART_RADIUS, 0, 0]}
          minPointSize={1}
          maxBarSize={14}
          {...motion}
        >
          {points.map((p, i) => (
            <Cell key={p.label} fill={i === active ? 'var(--color-value)' : 'var(--color-rest)'} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
