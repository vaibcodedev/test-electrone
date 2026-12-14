import { cn } from '@/lib/utils'
import { useState, type ReactElement } from 'react'
import { startOfDay, subDays } from 'date-fns'
import type { FunnelRow, Platform } from '@shared/domain/freelance'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { Segmented } from '@/components/common/form/segmented'
import { WithRate } from '@/components/common/data/funnel'
import { type FunnelColumn } from '@/components/common/data/funnel'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { fmtReplyTime, fmtPercent } from '@/lib/format/format'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { WeeklyChart } from '@/components/common/data/weekly-chart'
import { Funnel, FunnelTable } from '@/components/common/data/funnel'

const RANGES = [
  { value: '30', label: '30 днів' },
  { value: '90', label: '90 днів' },
  { value: '365', label: 'Рік' }
] as const
type Range = (typeof RANGES)[number]['value']

/** Chart tokens only (design-system → Графики): chart-1/chart-2 are the validated pair in both themes. */
const WEEKLY_CONFIG = {
  sent: { label: 'Надіслано', color: 'var(--chart-1)' },
  replied: { label: 'Відповіли', color: 'var(--chart-2)' }
}
const WEEKLY_KEYS = ['sent', 'replied'] as const

/** Group table columns; the credits column only for platforms that have credits (Connects). */
function columns(creditsName: string): FunnelColumn<FunnelRow>[] {
  return [
    { header: 'Відгуків', cell: (r) => r.sent },
    { header: 'Відповіді', cell: (r) => <WithRate value={r.replied} rate={r.replyRate} /> },
    { header: 'Контракти', cell: (r) => <WithRate value={r.hired} rate={r.hireRate} /> },
    ...(creditsName ? [{ header: creditsName, cell: (r: FunnelRow) => r.credits }] : [])
  ]
}

/** Funnel, conversion by task type and template, weekly activity for one platform. */
export function StatsTab({ platform }: { platform: Platform }): ReactElement {
  const [range, setRange] = useState<Range>('90')
  // No `to`: the server counts up to "now" on every refetch, so new proposals show up without reopening.
  // `from` is a local midnight — the query key stays stable within a day.
  const from = startOfDay(subDays(new Date(), Number(range))).getTime()
  const query = useInPlaceApi('freelance', 'stats', { platformId: platform.id, from })
  const { data: stats } = query
  const skeleton = useDelayedSkeleton(!stats)

  if (query.failed)
    return <LoadError title="Не вдалося завантажити статистику" onRetry={query.retry} />
  if (skeleton || !stats)
    return (
      <SkeletonReveal className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64 rounded-full" />
        <div className="grid grid-cols-1 gap-3 @3xl/page:grid-cols-12">
          {/* The funnel and the weekly chart (ChartCard sm + legend) at their usual 1440 height. */}
          <CardSkeleton height={319} className="@3xl/page:col-span-5" />
          <CardSkeleton height={319} className="@3xl/page:col-span-7" />
        </div>
      </SkeletonReveal>
    )
  const t = stats.totals
  const cols = columns(platform.creditsName)

  // min-h-full without data: the empty state is centred under the period switch.
  return (
    <div className={cn('flex flex-col gap-4', t.sent === 0 && 'min-h-full')}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Segmented
          className="w-fit"
          value={range}
          onChange={setRange}
          options={RANGES.map((r) => ({ value: r.value, label: r.label }))}
        />
        <span className="text-caption text-muted-foreground">
          {stats.avgReplyHours !== null
            ? `Клієнти відповідають у середньому ${fmtReplyTime(stats.avgReplyHours)}`
            : 'Відповідей поки немає'}
        </span>
      </div>

      {t.sent === 0 ? (
        <EmptyState
          illustration="chart"
          title="За цей період відгуків немає"
          hint="Статистика з’явиться, коли ви надішлете кілька відгуків."
        />
      ) : (
        <>
          {/* Side by side from @3xl of the page: narrower (960, the AI chat) the funnel and the chart stack. */}
          <div className="stagger grid grid-cols-1 gap-3 @3xl/page:grid-cols-12">
            <Card className="@3xl/page:col-span-5">
              <CardHeader>
                <CardTitle>Воронка</CardTitle>
                <CardDescription>
                  Відповіли на {fmtPercent(t.replyRate)} відгуків, контракт у{' '}
                  {fmtPercent(t.hireRate)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Funnel
                  steps={[
                    { label: 'Надіслано', value: t.sent },
                    { label: 'Відповіли', value: t.replied },
                    { label: 'Інтерв’ю', value: t.interview },
                    { label: 'Контракт', value: t.hired }
                  ]}
                />
              </CardContent>
            </Card>
            <WeeklyChart
              className="@3xl/page:col-span-7"
              title="За тижнями"
              meta="Скільки відгуків надіслано й на скільки відповіли"
              config={WEEKLY_CONFIG}
              keys={WEEKLY_KEYS}
              weeks={stats.weekly}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 @3xl/page:grid-cols-2">
            <FunnelTable
              title="За типами завдань"
              description="Де вас частіше обирають"
              groupHeader="Тип завдання"
              rows={stats.byNiche}
              columns={cols}
            />
            <FunnelTable
              title="За шаблонами"
              description="Які тексти відгуків працюють краще"
              groupHeader="Шаблон"
              rows={stats.byTemplate}
              columns={cols}
            />
          </div>
        </>
      )}
    </div>
  )
}
