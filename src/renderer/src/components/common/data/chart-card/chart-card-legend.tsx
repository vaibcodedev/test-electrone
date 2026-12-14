import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import type { ChartConfig } from '@/components/ui/chart'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { ChartSeries } from './use-chart-series'

/**
 * The legend of a chart with two or more series, as toggles (shadcn ToggleGroup, 32px): a swatch shaped like the mark
 * (a bar → a square) and a short name. A series on the plot — tinted chip, filled swatch; switched off — plain text,
 * an empty swatch outline (not colour alone; `aria-pressed` for screen readers).
 */
export function ChartCardLegend<K extends string>({
  config,
  series
}: {
  config: ChartConfig
  series: ChartSeries<K>
}): ReactElement {
  return (
    <ToggleGroup
      type="multiple"
      size="sm"
      spacing={1}
      value={series.shown}
      onValueChange={(v) => series.setShown(v as K[])}
      aria-label="Що показати на графіку"
      data-chart-legend=""
    >
      {series.keys.map((key) => {
        const item = config[key]
        const off = series.isHidden(key)
        return (
          <ToggleGroupItem
            key={key}
            value={key}
            className="gap-2 px-2.5 font-normal on:font-medium"
          >
            {/* Colour as information keeps its colour in Windows high contrast (docs/design-system.md §17). */}
            <span
              aria-hidden
              className={cn(
                'size-3 shrink-0 rounded-xs forced-color-adjust-none',
                off && 'ring-2 ring-current ring-inset'
              )}
              style={{ backgroundColor: off ? undefined : item?.color, color: item?.color }}
            />
            {item?.label}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
