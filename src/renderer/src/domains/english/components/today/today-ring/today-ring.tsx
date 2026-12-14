import type { ReactElement } from 'react'
import { CircleCheck } from 'lucide-react'
import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts'
import { ChartContainer } from '@/components/ui/chart'
import { ringConfig } from '../../../model/today'

/**
 * The day's goal as a ring (one value, one validated hue — dataviz): what is done of what today's session holds.
 * The words beside it carry the numbers; the ring is their picture. 40px: the height of the low «Сьогодні» row.
 */
export function TodayRing({ done, total }: { done: number; total: number }): ReactElement {
  // Up to 99 until all is done: «100%» beside cards still left read as a mistake (and is wider than the ring).
  const pct = !total || done >= total ? 100 : Math.min(99, Math.round((done / total) * 100))
  return (
    <div className="relative size-10 shrink-0" role="img" aria-label={`Готово ${done} з ${total}`}>
      <ChartContainer
        config={ringConfig}
        // ChartContainer paints the track bg-muted, which is the card's own colour in the dark theme.
        className="aspect-square size-10 [&_.recharts-radial-bar-background-sector]:fill-foreground/20"
      >
        {/* No accessibility layer: the wrapper is the image («Готово X з Y»); a focusable svg inside it was a tab stop
        with nothing to say. */}
        <RadialBarChart
          accessibilityLayer={false}
          data={[{ done: pct }]}
          startAngle={90}
          endAngle={-270}
          innerRadius={15.5}
          outerRadius={20}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar
            dataKey="done"
            fill="var(--color-done)"
            cornerRadius={4}
            background={{ fill: 'var(--foreground)', fillOpacity: 0.09 }}
            isAnimationActive={false}
          />
        </RadialBarChart>
      </ChartContainer>
      <div className="absolute inset-0 flex items-center justify-center">
        {total && done >= total ? (
          <CircleCheck className="size-4 text-success" />
        ) : (
          <span className="text-meta font-semibold tabular-nums">{pct}%</span>
        )}
      </div>
    </div>
  )
}
