import type { BarProps } from 'recharts'

/**
 * One look for every recharts chart (docs/design-system.md §11 «Графіки»): spread these instead of setting axes,
 * bars and grid per page.
 */

/**
 * The value axis of every chart with one (recharts `YAxis`): as wide as its longest tick (`width="auto"`
 * measures the labels), so «105» or «3,5 тис.» is never cut on the left. A fixed width plus a negative
 * chart margin (`left: -20`) clipped the first digit of three-digit counts. The chart margin on the left stays 0.
 * Four ticks: enough to read a height, few enough that the grid stays quiet.
 */
export const Y_AXIS = { width: 'auto', tickLine: false, axisLine: false, tickCount: 4 } as const

/** The category axis: no line or ticks of its own (the grid's baseline is the line), labels 8px under the plot. */
export const X_AXIS = { tickLine: false, axisLine: false, tickMargin: 8 } as const

/** Hairline grid along the value axis only; its colour (foreground/8, solid) comes from `ChartContainer`. */
export const GRID = { vertical: false } as const

/** Corner of a bar's data end, px (the 4px of dataviz; the baseline end stays square). */
export const CHART_RADIUS = 4

/** The smallest visible bar, px: a 50 ₴ coffee next to a 100 000 ₴ month still shows that it is there. */
const NON_ZERO_MIN = 3
const nonZero: NonNullable<BarProps['minPointSize']> = (value) => (value ? NON_ZERO_MIN : 0)

/**
 * A column: at most 24px wide whatever the slot (one month with data in a year no longer fills its whole slot),
 * the data end rounded, the baseline square, a non-zero value never vanishes and zero draws nothing.
 */
export const BAR = {
  radius: [CHART_RADIUS, CHART_RADIUS, 0, 0] as [number, number, number, number],
  maxBarSize: 24,
  minPointSize: nonZero
}

/** 2px of the card between the bars of one slot (dataviz «surface gap»). */
export const BAR_GAP = 2

const COMPACT = new Intl.NumberFormat('uk-UA', { notation: 'compact', maximumFractionDigits: 1 })

/**
 * Value-axis tick: «8 тис.», «1,5 млн». No currency in every tick — the card's meta line names it once
 * («у гривнях»); exact sums are in the tooltip and the table.
 */
export const compactTick = (value: number): string => COMPACT.format(value)
