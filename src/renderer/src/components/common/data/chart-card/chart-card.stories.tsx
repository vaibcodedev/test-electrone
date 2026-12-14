import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { BAR, BAR_GAP, GRID, X_AXIS, Y_AXIS, compactTick } from '@/lib/ui/chart-axis'
import { ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { ChartCard, ChartCardSkeleton, useChartSeries, type ChartTableData } from './'

const MONTHS = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру']
const KEYS = ['income', 'expenses'] as const
const config = {
  income: { label: 'Доходи', color: 'var(--chart-1)' },
  expenses: { label: 'Витрати', color: 'var(--chart-2)' }
} satisfies ChartConfig

type Row = { m: string; income: number; expenses: number }
const full = (f: (i: number) => [number, number]): Row[] =>
  MONTHS.map((m, i) => ({ m, income: f(i)[0], expenses: f(i)[1] }))

const DATA = {
  many: full((i) => [20000 + ((i * 7919) % 40000), 9000 + ((i * 3571) % 15000)]),
  // The case that looked broken: one month with money, the small expense next to a big income.
  oneMonth: full((i) => (i === 11 ? [8000, 480] : [0, 0])),
  big: full((i) => [1_200_000 + i * 90_000, 400_000 + ((i * 37_000) % 300_000)])
}

const table = (rows: Row[]): ChartTableData => ({
  slot: 'Місяць',
  columns: ['Доходи', 'Витрати'],
  rows: rows.map((r) => ({ label: r.m, cells: [String(r.income), String(r.expenses)] }))
})

function Demo({
  rows,
  title = 'Доходи й витрати за рік',
  meta = 'Січень — грудень 2026 · у гривнях',
  empty
}: {
  rows: Row[]
  title?: string
  meta?: string
  empty?: boolean
}): ReactElement {
  const series = useChartSeries(KEYS)
  return (
    <ChartCard
      title={title}
      meta={meta}
      help="Доходи — після комісій платформ, витрати — усі. Кожна сума — за курсом дня своєї операції."
      config={config}
      series={series}
      summary={`${title}: стовпчики за 12 місяців`}
      table={table(rows)}
      empty={
        empty && (
          <p className="text-body text-muted-foreground">
            Графік з’явиться після першого доходу або витрати
          </p>
        )
      }
    >
      {(a11y) => (
        <BarChart
          {...a11y}
          data={rows}
          barGap={BAR_GAP}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        >
          <CartesianGrid {...GRID} />
          <XAxis {...X_AXIS} dataKey="m" interval={0} />
          <YAxis {...Y_AXIS} tickFormatter={compactTick} />
          <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
          {KEYS.map((k) => (
            <Bar
              key={k}
              dataKey={k}
              fill={`var(--color-${k})`}
              hide={series.isHidden(k)}
              {...BAR}
            />
          ))}
        </BarChart>
      )}
    </ChartCard>
  )
}

const meta = {
  title: 'Common/Data/ChartCard',
  component: Demo,
  args: { rows: DATA.many },
  decorators: [
    (Story): ReactElement => (
      <div className="w-200 max-w-full">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** A year of data, two series: the legend under the plot toggles them. */
export const ManyMonths: Story = {}
/** Data in one month only: 12 slots stay, the bars keep their 24px, the small sum still shows (3px minimum). */
export const OneMonth: Story = { args: { rows: DATA.oneMonth } }
/** Millions: compact ticks («1,2 млн»), the axis as wide as its longest label. */
export const BigNumbers: Story = { args: { rows: DATA.big } }
/** Nothing to draw: the sentence in the plot's box, no legend, no empty grid. */
export const Empty: Story = { args: { rows: DATA.oneMonth, empty: true } }
/** Long title and meta line wrap instead of pushing the card wider. */
export const LongLabels: Story = {
  args: {
    title:
      'Доходи після комісій платформ і всі витрати, включно з конектами, за останні дванадцять місяців',
    meta: 'Грудень 2025 — листопад 2026 · у гривнях за курсом дня кожної операції, суми без курсу — у підказці'
  }
}
/** While the data loads: the same boxes (title, meta, plot, legend). */
export const Loading: Story = { render: (): ReactElement => <ChartCardSkeleton legend /> }
