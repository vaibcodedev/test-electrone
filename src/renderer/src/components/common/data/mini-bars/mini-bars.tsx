import type { ReactElement } from 'react'
import { Bar, BarChart, Cell } from 'recharts'
import { cn } from '@/lib/utils'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'

export interface MiniBarsPoint {
  /** Tooltip heading, e.g. a week range. */
  label: string
  value: number
}

const config = { value: { label: 'Значення', color: 'var(--chart-1)' } } satisfies ChartConfig

/** Fewer than two non-empty points is no trend: the caller shows a quiet text instead. */
export function hasTrend(points: MiniBarsPoint[]): boolean {
  return points.filter((p) => p.value > 0).length >= 2
}

/**
 * A tiny bar chart for a trend next to a number (dataviz skill: one series → one hue, no legend, no axes; the
 * emphasised bar is solid, the rest muted; exact values on hover and in `summary` for assistive technology).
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
        <Bar dataKey="value" radius={[3, 3, 0, 0]} minPointSize={1} maxBarSize={14}>
          {points.map((p, i) => (
            <Cell key={p.label} fill="var(--color-value)" fillOpacity={i === active ? 1 : 0.35} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
