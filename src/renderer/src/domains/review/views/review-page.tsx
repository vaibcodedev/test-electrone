import { type ReactElement, useMemo } from 'react'
import { addDays } from 'date-fns'
import { KEEP_PERIOD, useApi, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { dayKey } from '@/lib/format/format'
import { useNavVisibility } from '@/hooks/nav/use-nav-visibility'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import { Illustration } from '@/components/common/feedback/illustration'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { WEEK_SERIES_DEFAULT } from '@shared/domain/review'
import { visibleSnapshot } from '../model/visible'
import { currentWeekKey, parseKey } from '../model/week'
import { headline, isEmpty, wideSections, hasMoney } from '../model/snapshot'
import { useReviewWeek } from '../hooks/use-review-week'
import { SectionCard } from '../components/section-card'
import { MoneyCard } from '../components/money-card'
import { WeekNotes } from '../components/week-notes'
import { WeekArchive } from '../components/week-archive'
import { WeekSwitcher } from '../components/week-switcher'
import { PendingCard } from '../components/pending-card'
import { DoneCard } from '../components/done-card'
import { UpcomingCard } from '../components/upcoming-card'
import { TimeByCard } from '../components/time-by-card'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function ReviewPage(): ReactElement {
  const { week, isCurrent, setWeek, shift } = useReviewWeek()
  const review = useInPlaceApi('review', 'get', isCurrent ? {} : { weekStart: week }, KEEP_PERIOD)
  const { data, isLoading } = review
  // The mini-graphs are an extra: no data (or a failure) just leaves the tiles without them.
  const { data: series } = useApi(
    'review',
    'series',
    { weeks: WEEK_SERIES_DEFAULT },
    {
      meta: { inlineError: true }
    }
  )
  // Sections switched off in «Налаштування → Меню» drop out of the view; the frozen snapshot stays as it is.
  const { prefs } = useNavVisibility()
  const rawSnapshot = data?.snapshot
  const snapshot = useMemo(
    () => (rawSnapshot ? visibleSnapshot(rawSnapshot, prefs) : undefined),
    [rawSnapshot, prefs]
  )
  const title = useMemo(() => (snapshot ? headline(snapshot) : ''), [snapshot])
  const filled = snapshot?.sections.filter((s) => !isEmpty(s)) ?? []
  const unchanged = snapshot?.sections.filter(isEmpty) ?? []
  const wide = wideSections(filled)
  const quiet = !!snapshot && filled.length === 0
  const previousWeek = dayKey(addDays(parseKey(currentWeekKey()), -7))
  const skeleton = useDelayedSkeleton(isLoading || !data || !snapshot)
  if (review.failed)
    return <LoadError title="Не вдалося завантажити підсумки" onRetry={review.retry} />
  // The route's own skeleton, delayed: a fast load doesn't flash. Switching weeks keeps the old one (KEEP_PERIOD).
  if (skeleton || isLoading || !data || !snapshot) return <PageSkeleton kind="overview" />
  const [pendingCard, doneCard, upcomingCard] = gridRow([5, 3, 4])

  return (
    <Page>
      <PageHeader
        title="Підсумки тижня"
        subtitle={
          isCurrent
            ? 'Поточний тиждень'
            : week === previousWeek
              ? 'Минулий тиждень'
              : 'Тиждень з архіву'
        }
        actions={
          <>
            <WeekSwitcher
              week={week}
              isCurrent={isCurrent}
              onShift={shift}
              onToCurrent={() => setWeek(currentWeekKey())}
            />
            <WeekArchive current={week} onPick={setWeek} />
          </>
        }
      />
      <PageBody>
        <PageGrid className="stagger">
          <div className="col-span-12 flex items-start justify-between gap-6 pb-2">
            <div className="min-w-0">
              {/* A smaller size on a narrow page: a fact like «100 млн USD на руки» never breaks inside. */}
              <h2 className="font-display max-w-[28ch] text-headline leading-[1.08] text-balance wrap-break-word @xl/page-grid:text-title">
                {title}
              </h2>
              {quiet && (
                <p className="mt-2 text-caption text-muted-foreground">
                  Цифри збираються із закритих карток, відгуків, нотаток і повторень за тиждень.
                </p>
              )}
            </div>
            {quiet && <Illustration name="moon" className="mr-2 hidden @xl/page-grid:block" />}
          </div>

          {filled.length > 0 && (
            <div className="col-span-12 grid grid-flow-dense grid-cols-1 gap-3 @xl/page-grid:grid-cols-2">
              {filled.map((s) => (
                <SectionCard
                  key={s.id}
                  section={s}
                  wide={wide.has(s.id)}
                  series={series}
                  week={week}
                />
              ))}
            </div>
          )}
          {/* A wall of identical «nothing here» cards says nothing; one line names the quiet sections. */}
          {!quiet && unchanged.length > 0 && (
            <p className="col-span-12 text-body text-muted-foreground">
              Без змін {isCurrent ? 'цього тижня' : 'за тиждень'}:{' '}
              {unchanged.map((s) => s.title).join(', ')}.
            </p>
          )}

          {/* Frozen weeks of older versions have no breakdown: the card is left out, not shown empty. */}
          {snapshot.timeBy && <TimeByCard timeBy={snapshot.timeBy} />}

          {hasMoney(snapshot.money) && <MoneyCard money={snapshot.money} />}

          <PendingCard pending={snapshot.pending} asOf={snapshot.asOf} className={pendingCard} />
          <DoneCard done={snapshot.done} className={doneCard} />
          <UpcomingCard upcoming={snapshot.upcoming} past={!isCurrent} className={upcomingCard} />

          <WeekNotes
            key={data.weekStart}
            weekStart={data.weekStart}
            summary={data.summary}
            plan={data.plan}
          />
        </PageGrid>
      </PageBody>
    </Page>
  )
}
