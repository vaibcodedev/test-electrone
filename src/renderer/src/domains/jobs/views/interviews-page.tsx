import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { format } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import type { StageWithApplication } from '@shared/domain/jobs'
import { emptyBaseOptions, KEEP_PERIOD, useApi } from '@/api/query'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { LOCALE } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { needsSchedule } from '../model/schedule-stage'
import { ScheduleStageHost } from '../components/applications/schedule-stage'
import { usePresenceList } from '@/hooks/ui/use-presence-list'
import { UPCOMING_LIMIT } from '../model/constants'
import { groupUpcoming } from '../model/group-upcoming'
import { CutNote } from '../components/interviews/cut-note'
import { StageList } from '../components/interviews/stage-list'
import { PastStageList } from '../components/interviews/past-stage-list'
import { UndatedList } from '../components/interviews/undated-list'

/** History is a range: 30 at a time, «Показати раніші» adds the next 30 (docs/design-system.md → Формы). */
const PAST_STEP = 30

/** One empty history for every render while loading: usePresenceList compares the array itself. */
const NO_PAST: StageWithApplication[] = []

const stageKey = (s: StageWithApplication): string => s.id

/** All interview rounds and test deadlines across vacancies: upcoming first, then history with outcomes. */
export function InterviewsPage(): ReactElement {
  const navigate = useNavigate()
  const [now] = useState(() => Date.now())
  const [pastLimit, setPastLimit] = useState(PAST_STEP)
  // No stages and no vacancy at an interview (the menu's counts): the empty state at once, no skeleton.
  const blank = emptyBaseOptions(useRouteBaseEmpty())
  const upcomingQ = useApi('jobs', 'upcoming', UPCOMING_LIMIT, blank)
  const pastQ = useApi('jobs', 'pastStages', pastLimit, { ...KEEP_PERIOD, ...blank })
  // Vacancies already in «Співбесіда» / «Тестове» with nothing in the calendar — the page must show them too.
  const interviewQ = useApi(
    'jobs',
    'list',
    { status: 'interview', limit: UPCOMING_LIMIT, offset: 0 },
    blank
  )
  const testQ = useApi('jobs', 'list', { status: 'test', limit: UPCOMING_LIMIT, offset: 0 }, blank)
  const upcoming = upcomingQ.data ?? []
  const past = pastQ.data ?? NO_PAST
  // «Показати раніші» unfolds the next 30 under the list instead of dropping them in.
  const pastRows = usePresenceList(past, stageKey)
  const inInterview = interviewQ.data ?? []
  const inTest = testQ.data ?? []
  // The empty state waits for all four: otherwise it flashes while the history is still loading.
  const loading = useDelayedSkeleton(
    upcomingQ.isLoading || pastQ.isLoading || interviewQ.isLoading || testQ.isLoading
  )
  const pastCut = past.length >= pastLimit
  const undated = [...inInterview, ...inTest].filter((a) => needsSchedule(a, a.status))
  const groups = groupUpcoming(upcoming, now)
  const passed = past.filter((s) => s.status === 'passed').length
  const failed = past.filter((s) => s.status === 'failed').length

  return (
    <Page>
      <PageHeader
        title="Співбесіди"
        subtitle="Усі етапи з вакансій. Час змінюється і тут, і в календарі — вони пов’язані."
        actions={
          <Button variant="soft" onClick={() => navigate('/calendar')}>
            <CalendarDays /> Календар
          </Button>
        }
      />
      <PageBody className="flex flex-col gap-6">
        {loading ? (
          <SkeletonReveal className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <RowSkeleton key={i} height={72} />
            ))}
          </SkeletonReveal>
        ) : upcoming.length === 0 && past.length === 0 && undated.length === 0 ? (
          <EmptyState
            illustration="headphone"
            title="Співбесід поки немає"
            hint="Відкрийте вакансію й додайте етап — скринінг, технічну співбесіду чи тестове."
            cta={{ label: 'До вакансій', onClick: () => navigate('/jobs/applications') }}
          />
        ) : (
          <>
            {undated.length > 0 && (
              <section className="flex flex-col gap-2">
                <h2 className="flex items-center gap-2 text-body font-medium">
                  Без дати <Badge variant="warn">{undated.length}</Badge>
                </h2>
                <p className="text-caption text-muted-foreground">
                  Вакансії вже на етапі співбесіди чи тестового, але в календарі нічого немає.
                </p>
                <UndatedList applications={undated} />
                {(inInterview.length === UPCOMING_LIMIT || inTest.length === UPCOMING_LIMIT) && (
                  <CutNote
                    where="у вакансіях"
                    label="Вакансії"
                    onClick={() => navigate('/jobs/applications')}
                  />
                )}
              </section>
            )}
            {groups.length === 0 ? (
              <Card className="py-5">
                <CardContent className="text-body text-muted-foreground">
                  Найближчих етапів немає.
                </CardContent>
              </Card>
            ) : (
              groups.map((g) => (
                <section key={g.title} className="flex flex-col gap-2">
                  <h2
                    className={cn(
                      'text-body font-medium',
                      g.title === 'Сьогодні' ? 'text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {g.title}
                    {g.title === 'Сьогодні' && ` · ${format(now, 'd MMMM', { locale: LOCALE })}`}
                  </h2>
                  <StageList stages={g.items} />
                </section>
              ))
            )}
            {upcoming.length === UPCOMING_LIMIT && (
              <CutNote where="в календарі" label="Календар" onClick={() => navigate('/calendar')} />
            )}

            {past.length > 0 && (
              <section className="flex flex-col gap-2 pt-2">
                <h2 className="text-body font-medium text-muted-foreground">
                  {/* A cut list doesn't show its size: «Минулі · 30» would read as «all of them». */}
                  Минулі{pastCut ? '' : ` · ${past.length}`}
                  {/* Counted over the loaded part only, so a cut history doesn't pretend it is the total. */}
                  {!pastCut &&
                    (passed > 0 || failed > 0) &&
                    ` — пройдено ${passed}, не пройдено ${failed}`}
                </h2>
                <PastStageList entries={pastRows} />
                {pastCut && (
                  <Button
                    variant="soft"
                    size="sm"
                    className="self-start"
                    onClick={() => setPastLimit((n) => n + PAST_STEP)}
                  >
                    Показати раніші
                  </Button>
                )}
              </section>
            )}
          </>
        )}
      </PageBody>
      <ScheduleStageHost />
    </Page>
  )
}
