import type { ReactElement } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CHART_HEIGHT, type ChartHeight } from './chart-card-model'

/**
 * A ChartCard while its data loads, box for box (title, meta line, the plot of the same height, the legend row):
 * the card doesn't move when the chart replaces it. `Skeleton inline` in the text rows — a line as tall as its text.
 */
export function ChartCardSkeleton({
  height = 'md',
  meta = true,
  legend = false,
  className
}: {
  height?: ChartHeight
  meta?: boolean
  /** The chart has two or more series (a legend row under the plot). */
  legend?: boolean
  className?: string
}): ReactElement {
  return (
    <Card className={className} aria-hidden>
      <CardHeader>
        <div className="text-body leading-tight">
          <Skeleton inline className="h-3.5 w-48 rounded-full" />
        </div>
        {meta && (
          <div className="text-caption">
            <Skeleton inline className="h-3 w-72 max-w-full rounded-full" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        <Skeleton className="rounded-2xl" style={{ height: CHART_HEIGHT[height] }} />
        {legend && <Skeleton className="mt-3 h-8 w-48 rounded-full" />}
      </CardContent>
    </Card>
  )
}
