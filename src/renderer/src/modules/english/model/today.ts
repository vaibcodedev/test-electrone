import { plural } from '@/lib/format/format'
import type { ChartConfig } from '@/components/ui/chart'

export const ringConfig = {
  done: { label: 'Готово', color: 'var(--chart-1)' }
} satisfies ChartConfig

export const barsConfig = {
  answers: { label: 'Відповідей', color: 'var(--chart-1)' }
} satisfies ChartConfig

export type Period = 'week' | 'month'

export const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30 }

export const days = (n: number): string => `${n} ${plural(n, ['день', 'дні', 'днів'])}`
