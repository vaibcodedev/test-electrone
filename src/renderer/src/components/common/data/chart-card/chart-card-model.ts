/** Plot heights of a chart card, px, x-axis labels included: the skeleton and the empty state take the same box. */
export const CHART_HEIGHT = { sm: 176, md: 208, lg: 256 } as const
export type ChartHeight = keyof typeof CHART_HEIGHT

/**
 * The values behind a chart as a table for screen readers (dataviz: every chart has a table twin): one row per slot
 * (a month, a week), one column per series, every cell already formatted («≈ 8 000,00 ₴»).
 */
export interface ChartTableData {
  /** Header of the slot column («Місяць», «Тиждень»). */
  slot: string
  columns: string[]
  rows: { label: string; cells: string[] }[]
}

/** What `aria-*` / `role` the chart's svg gets (spread on BarChart): an image named in a short sentence. */
export interface ChartA11y {
  role: 'img'
  'aria-label': string
}
