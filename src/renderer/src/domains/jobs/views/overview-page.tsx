import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Settings2 } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { cn } from '@/lib/utils'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { FollowUpsCard } from '../components/overview/follow-ups-card'
import { HabitCard } from '../components/overview/habit-card'
import { TodayCard } from '../components/overview/today-card'
import { UpcomingCard } from '../components/overview/upcoming-card'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

function Counter({
  label,
  value,
  hint,
  onClick,
  accent,
  className
}: {
  label: string
  value: number
  hint?: string
  onClick?: () => void
  accent?: boolean
  className?: string
}): ReactElement {
  return (
    <Card className={cn('gap-3 py-4', accent && 'bg-ink text-ink-foreground', className)}>
      <CardContent className="flex flex-col gap-2">
        <span
          className={cn(
            'text-body font-medium',
            accent ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {label}
        </span>
        {/* Wraps: in a narrow counter the button goes under the number instead of out of the card. */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <span className="font-display text-stat leading-none tabular-nums">{value}</span>
          {hint && onClick && (
            <Button
              variant="subtle"
              size="xs"
              className={cn(
                accent && 'bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/15'
              )}
              onClick={onClick}
            >
              {hint} <ArrowRight />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/** Job search hub landing: today's board habit, upcoming interviews, follow-ups, counters. */
export function JobsOverviewPage(): ReactElement {
  const navigate = useNavigate()
  const overview = useInPlaceApi('jobs', 'overview')
  const { data } = overview
  const skeleton = useDelayedSkeleton(!data)

  if (overview.failed)
    return <LoadError title="Не вдалося завантажити огляд" onRetry={overview.retry} />
  if (skeleton || !data) return <PageSkeleton kind="overview" />
  const [today, habit] = gridRow([5, 7])
  const counters = gridRow([4, 4, 4])
  const [upcoming, followUps] = gridRow([6, 6])

  return (
    <Page>
      <PageHeader
        title="Пошук роботи"
        subtitle="Сайти на сьогодні, найближчі співбесіди й те, що час довести до кінця."
        actions={
          <>
            <Button variant="soft" onClick={() => navigate('/jobs/boards')}>
              <Settings2 /> Сайти вакансій
            </Button>
            <Button variant="lime" onClick={() => navigate('/jobs/applications')}>
              Вакансії
            </Button>
          </>
        }
      />
      <PageBody>
        <PageGrid className="stagger">
          <TodayCard today={data.today} className={today} />
          <HabitCard today={data.today} className={habit} />

          <Counter
            className={counters[0]}
            label="Активних вакансій"
            value={data.activeCount}
            hint="Відкрити вакансії"
            onClick={() => navigate('/jobs/applications')}
          />
          {/* With no offers there is nothing to look at, and the move would repeat «Відкрити вакансії». */}
          <Counter
            className={counters[1]}
            label="Оферів"
            value={data.offers}
            accent={data.offers > 0}
            hint={data.offers > 0 ? 'Переглянути' : undefined}
            onClick={data.offers > 0 ? () => navigate('/jobs/applications') : undefined}
          />
          <Counter
            className={counters[2]}
            label="Питань до повторення"
            value={data.questionsDue}
            hint={data.questionsDue ? 'Почати тренування' : 'Усі питання'}
            onClick={() =>
              navigate(data.questionsDue ? '/jobs/questions/practice' : '/jobs/questions')
            }
          />

          <UpcomingCard upcoming={data.upcoming} className={upcoming} />
          <FollowUpsCard followUps={data.followUps} className={followUps} />
        </PageGrid>
      </PageBody>
    </Page>
  )
}
