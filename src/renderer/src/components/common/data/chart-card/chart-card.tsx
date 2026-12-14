import type { ReactElement, ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  CHART_HEIGHT,
  type ChartA11y,
  type ChartHeight,
  type ChartTableData
} from './chart-card-model'
import { ChartCardLegend } from './chart-card-legend'
import { ChartCardTable } from './chart-card-table'
import type { ChartSeries } from './use-chart-series'

/**
 * The one way to put a chart on a page (docs/design-system.md §11 «Графіки»): a card with a short title, one line of
 * what it covers (the period, the unit — named once, not in every tick), the details behind «?», the legend as toggles
 * under the plot when there are two or more series (in the header it made the card taller than its neighbours), a plot of a fixed height (the skeleton and the empty state take the same box) and
 * the values as a hidden table for screen readers. The chart itself (`BarChart`…) comes as `children(a11y)`: spread
 * `a11y` on it — the svg is then an image named by `summary`, still focusable for the arrow keys of recharts.
 */
export function ChartCard({
  title,
  meta,
  help,
  config,
  series,
  height = 'md',
  empty,
  summary,
  table,
  heading,
  className,
  children
}: {
  title: string
  /** One line under the title: the period and the unit («Січень — грудень 2026 · у гривнях»). */
  meta?: ReactNode
  /** What is counted and how — behind «?» beside the title. */
  help?: string
  config: ChartConfig
  /** Two or more series: their toggles under the plot (useChartSeries). One series needs no legend. */
  series?: ChartSeries
  height?: ChartHeight
  /** Nothing to draw: this instead of the plot, in the same box (a sentence, maybe an action or a picture). */
  empty?: ReactNode
  /** The chart image's name for screen readers, one short sentence. */
  summary: string
  table: ChartTableData
  /** The title is a level-2 heading (cards of an overview page). */
  heading?: boolean
  className?: string
  children: (a11y: ChartA11y) => ReactElement
}): ReactElement {
  const box = { height: CHART_HEIGHT[height] }
  return (
    <Card className={className} data-chart-card="">
      <CardHeader>
        <CardTitle
          className="flex items-center gap-1"
          {...(heading ? { role: 'heading', 'aria-level': 2 } : {})}
        >
          {title}
          {/* -my-1: the 24px button doesn't make the title row taller than a neighbour card's. */}
          {help && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="-my-1"
                  aria-label="Що тут враховано"
                >
                  <CircleHelp className="text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">{help}</TooltipContent>
            </Tooltip>
          )}
        </CardTitle>
        {meta && <CardDescription>{meta}</CardDescription>}
      </CardHeader>
      <CardContent>
        {empty ? (
          <div className="flex flex-col items-center justify-center gap-3 text-center" style={box}>
            {empty}
          </div>
        ) : (
          <>
            <ChartContainer config={config} className="aspect-auto w-full" style={box}>
              {children({ role: 'img', 'aria-label': summary })}
            </ChartContainer>
            {series && (
              <div className="mt-3">
                <ChartCardLegend config={config} series={series} />
              </div>
            )}
            <ChartCardTable caption={title} data={table} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
