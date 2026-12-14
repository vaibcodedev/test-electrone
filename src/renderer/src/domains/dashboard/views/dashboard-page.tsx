import { Fragment, type ReactElement, type ReactNode } from 'react'
import { QUICK_ADD_PLACE } from '@/app/navigation'
import { useApi } from '@/api/query'
import { useNavVisibility } from '@/hooks/nav/use-nav-visibility'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { LoadError } from '@/components/common/feedback/load-error'
import { Activity } from '../components/activity'
import { Agenda } from '../components/agenda'
import { GuideHint } from '../components/guide-hint'
import { PinnedCard } from '../components/pinned-card'
import { RecentCard } from '../components/recent-card'
import { InboxIdeasCard } from '../components/inbox-ideas-card'
import { ReadingCard } from '../components/reading-card'
import { QuickTiles } from '../components/home-tiles'
import { TimerTile } from '../components/timer-tile'
import { EnglishTile } from '../components/english-tile'
import { QUICK_TILES } from '../model/quick-tiles'
import { TodayCard } from '../components/today-card'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** A home tile of a row: its base width on the 12-column grid and how it renders with the classes it got. */
interface Tile {
  key: string
  base: number
  /** false — its section is switched off in «Налаштування → Меню». */
  shown: boolean
  render: (className: string) => ReactNode
}

/** The shown tiles of one row share the grid (gridRow); a row with none renders nothing. */
function Row({ tiles }: { tiles: Tile[] }): ReactElement | null {
  const shown = tiles.filter((t) => t.shown)
  const classes = gridRow(shown.map((t) => t.base))
  if (shown.length === 0) return null
  return (
    <>
      {shown.map((t, i) => (
        <Fragment key={t.key}>{t.render(classes[i])}</Fragment>
      ))}
    </>
  )
}

/**
 * Home: loads the dashboard once (refreshed every minute) and lays the tiles out on the page grid (PageGrid).
 * Tiles of sections switched off in the menu drop out and the rest of their row widens; the cross-module rows
 * (pinned, recent, activity) always stay.
 */
export function DashboardPage(): ReactElement {
  const { data, isError, refetch } = useApi('app', 'dashboard', undefined, {
    refetchInterval: 60_000
  })
  const { isShown } = useNavVisibility()
  const skeleton = useDelayedSkeleton(!data)
  if (!data && isError)
    return <LoadError title="Не вдалося завантажити головну" onRetry={() => void refetch()} />
  // Same shape as the route skeleton (handle.skeleton = 'dashboard'): no jump between the two.
  if (skeleton || !data) return <PageSkeleton kind="dashboard" />

  const quick = QUICK_TILES.filter((q) => isShown(QUICK_ADD_PLACE[q.target]))
  // The cross-module lists always stay: three a row on a wide page.
  const lists = gridRow([4, 4, 4])

  return (
    <div className="h-full overflow-y-auto p-6">
      {/* No visible page title on Home (the tiles speak for themselves); a screen reader still gets one. */}
      <h1 className="sr-only">Головна</h1>
      <PageGrid className="stagger">
        <GuideHint />
        <Row
          tiles={[
            {
              key: 'today',
              base: 7,
              shown: isShown('/boards'),
              render: (className) => (
                <TodayCard
                  cards={data.today.cards}
                  overdue={data.today.overdue}
                  overdueTotal={data.today.overdueTotal}
                  className={className}
                />
              )
            },
            {
              key: 'agenda',
              base: 5,
              shown: isShown('/calendar'),
              render: (className) => <Agenda items={data.today.agenda} className={className} />
            }
          ]}
        />

        <Row
          tiles={[
            {
              key: 'quick',
              base: 6,
              shown: quick.length > 0,
              render: (className) => <QuickTiles tiles={quick} className={className} />
            },
            {
              key: 'timer',
              base: 3,
              // A running timer is shown even with «Клієнти» off: it must stay stoppable.
              shown: isShown('/clients') || data.timer != null,
              render: (className) => (
                <TimerTile
                  timer={data.timer}
                  weekMinutes={data.weekMinutes}
                  className={className}
                />
              )
            },
            {
              key: 'english',
              base: 3,
              shown: isShown('/english'),
              render: (className) => (
                <EnglishTile
                  due={data.english.due}
                  word={data.english.wordOfDay}
                  className={className}
                />
              )
            }
          ]}
        />

        <PinnedCard pinned={data.pinned} className={lists[0]} />
        <RecentCard recent={data.recent} className={lists[1]} />
        <Activity data={data.activity} className={lists[2]} />

        <Row
          tiles={[
            {
              key: 'inbox',
              base: 6,
              shown: isShown('/ideas'),
              render: (className) => (
                <InboxIdeasCard ideas={data.inboxIdeas} className={className} />
              )
            },
            {
              key: 'reading',
              base: 6,
              shown: isShown('/bookmarks'),
              render: (className) => <ReadingCard reading={data.reading} className={className} />
            }
          ]}
        />
      </PageGrid>
    </div>
  )
}
