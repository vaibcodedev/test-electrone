import type { ReactElement } from 'react'
import { CircleCheck } from 'lucide-react'
import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts'
import { ChartContainer } from '@/components/ui/chart'
import { ringConfig } from '../../../model/today'

/**
 * The day's goal as a ring (one value, one validated hue — dataviz): what is done of what today's session holds.
 * The words beside it carry the numbers; the ring is their picture.
 */
export function TodayRing({ done, total }: { done: number; total: number }): ReactElement {
  const pct = total ? Math.round((done / total) * 100) : 100
  return (
    <div className="relative size-16 shrink-0" role="img" aria-label={`Готово ${done} з ${total}`}>
      <ChartContainer
        config={ringConfig}
        // ChartContainer paints the track bg-muted, which is the card's own colour in the dark theme.
        className="aspect-square size-16 [&_.recharts-radial-bar-background-sector]:fill-foreground/20"
      >
        <RadialBarChart
          data={[{ done: pct }]}
          startAngle={90}
          endAngle={-270}
          innerRadius={25}
          outerRadius={32}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar
            dataKey="done"
            fill="var(--color-done)"
            cornerRadius={8}
            background={{ fill: 'var(--foreground)', fillOpacity: 0.09 }}
            isAnimationActive={false}
          />
        </RadialBarChart>
      </ChartContainer>
      <div className="absolute inset-0 flex items-center justify-center">
        {total && done >= total ? (
          <CircleCheck className="size-6 text-success" />
        ) : (
          <span className="text-body font-semibold tabular-nums">{pct}%</span>
        )}
      </div>
    </div>
  )
}
