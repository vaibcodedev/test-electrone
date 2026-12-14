import { useMemo, useState, type ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import type { Currency } from '@shared/domain/crm'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { useApi } from '@/api/query'
import { Y_AXIS } from '@/lib/ui/chart-axis'
import { moneyEntries, CURRENCY_SIGN } from '@/lib/format/money'
import { capitalize, fmtMoney } from '@/lib/format/format'
import { Segmented } from '@/components/common/form/segmented'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'
import { CardState } from '../../card-state'
import { monthLabel, monthShort } from '@/lib/format/month'
import { useDelayedData } from '@/hooks/ui/use-skeleton'

const COMPACT = new Intl.NumberFormat('uk-UA', { notation: 'compact', maximumFractionDigits: 1 })

const chartConfig = {
  income: { label: 'Доходи', color: 'var(--chart-1)' },
  expenses: { label: 'Витрати', color: 'var(--chart-2)' }
} satisfies ChartConfig

function sumOf(m: MoneyByCurrency | undefined, c: Currency): number {
  return m?.[c] ?? 0
}

/**
 * Two series (income vs expenses) over 12 months → legend + tooltip; palette validated with the dataviz
 * validator. The month picked in MonthSwitcher is the bold, foreground tick.
 */
export function YearChart({ month }: { month: string }): ReactElement {
  const data = useDelayedData(useApi('finance', 'overview').data)
  const currencies = useMemo(() => {
    const totals = new Map<Currency, number>()
    for (const m of data?.months ?? []) {
      for (const [c, v] of moneyEntries(m.income)) totals.set(c, (totals.get(c) ?? 0) + Math.abs(v))
      for (const [c, v] of moneyEntries(m.expenses))
        totals.set(c, (totals.get(c) ?? 0) + Math.abs(v))
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  }, [data])
  const [picked, setPicked] = useState<Currency | null>(null)
  const currency = picked && currencies.includes(picked) ? picked : (currencies[0] ?? 'USD')

  // Shaped like the card (title, description, plot), so nothing jumps when the data arrives.
  if (!data)
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-48 rounded-full" />
          <Skeleton className="h-4 w-72 max-w-full rounded-full" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 rounded-2xl" />
        </CardContent>
      </Card>
    )
  const rows = data.months.map((m) => ({
    key: m.month,
    full: monthLabel(m.month),
    income: sumOf(m.income, currency),
    expenses: sumOf(m.expenses, currency)
  }))
  const hasData = rows.some((r) => r.income || r.expenses)
  // «за рік» alone doesn't say which year: the window is named by its first and last month.
  // Was the page's subtitle: the currencies are never mixed — the chart shows one at a time.
  const what =
    'доходи після комісій платформ і всі витрати, включно з конектами; валюти не змішуються'
  const description =
    rows.length > 0 ? `${rows[0].full} — ${rows[rows.length - 1].full}: ${what}` : capitalize(what)
  // Compact ticks («50 млн $», «3,5 тис. $»; the axis measures them, Y_AXIS); tooltips keep exact amounts.
  const sign = (CURRENCY_SIGN as Record<string, string>)[currency] ?? currency
  const tick = (v: number): string => `${COMPACT.format(v)} ${sign}`

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Доходи й витрати за рік
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        {currencies.length > 1 && (
          <CardAction>
            <Segmented
              className="w-fit"
              size="xs"
              value={currency}
              onChange={(c) => setPicked(c)}
              options={currencies.map((c) => ({ value: c, label: c }))}
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
            <BarChart
              data={rows}
              margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
              barGap={2}
              barCategoryGap="22%"
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="key"
                // Every month signed (3-letter ticks fit even at 1100 px): recharts would otherwise hide
                // every second one, and with it possibly the bold selected month.
                interval={0}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={({ x, y, payload }) => {
                  const selected = payload.value === month
                  return (
                    <text
                      x={x}
                      y={y}
                      dy="0.71em"
                      textAnchor="middle"
                      fill={selected ? 'var(--foreground)' : 'var(--muted-foreground)'}
                      fontWeight={selected ? 600 : 400}
                    >
                      {monthShort(String(payload.value))}
                    </text>
                  )
                }}
              />
              <YAxis {...Y_AXIS} tickFormatter={tick} />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ''}
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {chartConfig[name as keyof typeof chartConfig]?.label}
                        </span>
                        <span className="font-medium tabular-nums">
                          {fmtMoney(Number(value), currency)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              {/* Recharts sorts legend items by name by default; keep the bars' order. */}
              <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
              <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <CardState
            illustration="wallet"
            text="Графік з’явиться після першого доходу або витрати"
          />
        )}
      </CardContent>
    </Card>
  )
}
