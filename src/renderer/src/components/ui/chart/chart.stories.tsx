import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bar, BarChart, XAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../chart'

const config = { count: { label: 'Зроблено', color: 'var(--chart-1)' } } satisfies ChartConfig
const data = Array.from({ length: 14 }, (_, i) => ({ day: String(i + 1), count: (i * 7) % 9 }))

const meta = { title: 'UI/Chart', component: ChartContainer } satisfies Meta<typeof ChartContainer>

export default meta
type Story = StoryObj<typeof meta>

/** One series, one hue, exact values on hover (as on the dashboard). */
export const Bars: Story = {
  args: { config, children: <div /> },
  render: (): ReactElement => (
    <ChartContainer config={config} className="h-48 w-96">
      <BarChart data={data}>
        <XAxis dataKey="day" tickLine={false} axisLine={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
        <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  )
}
