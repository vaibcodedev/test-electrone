import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { format, startOfDay, subDays } from 'date-fns'
import { ArrowRight, Plus } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import { useApi, useApiMutation } from '@/api/query'
import { fmtReplyTime, plural } from '@/lib/format/format'
import { scrollBehavior } from '@/lib/platform/dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ItemGroup } from '@/components/ui/item'
import { MoneyValue } from '@/components/common/data/money-value'
import { StatTile } from '@/components/common/data/stat-tile'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { PageGrid, gridRow, gridTile } from '@/components/layouts/page-grid'
import { SectionLabel } from '@/components/common/data/section-label'
import { EmptyValue } from '@/components/common/data/empty-value'
import { OverviewGoal } from '../components/overview/overview-goal'
import { NewProposalAction } from '../components/overview/new-proposal-action'
import { BodySkeleton } from '@/components/common/feedback/page-skeleton'
import { LOW_CREDITS } from '../model/constants'
import { CreditsRow } from '../components/overview/credits-row'
import { FunnelTable } from '../components/overview/funnel-table'
import { StaleList } from '../components/overview/stale-list'
import { ArchivedPlatforms } from '../components/overview/archived-platforms'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

export function FreelanceOverviewPage(): React.ReactElement {
  const navigate = useNavigate()
  const [from] = useState(() => startOfDay(subDays(new Date(), 29)).getTime())
  const [monthKey] = useState(() => format(new Date(), 'yyyy-MM'))
  const platformsQ = useApi('platforms', 'list')
  const allQ = useApi('platforms', 'list', { includeArchived: true })
  const goalsQ = useApi('goals', 'progress')
  const statsQ = useApi('freelance', 'stats', { from })
  const staleQ = useApi('proposals', 'stale', { days: 3 })
  const activeQ = useApi('projects', 'list', { status: 'active' })
  const monthQ = useApi('finance', 'month', { month: monthKey })
  // The cards' heights follow their data: they all come together after the route's skeleton (the usual page, or an
  // empty base's — the menu's counts know), so no card grows after it is shown and pushes the ones under it.
  const ready = [platformsQ, allQ, goalsQ, statsQ, staleQ, activeQ, monthQ].every(
    (q) => q.data !== undefined || q.isError
  )
  const skeleton = useDelayedSkeleton(!ready)
  const platformList = platformsQ.data ?? []
  const allPlatforms = allQ.data ?? []
  const archived = allPlatforms.filter((p) => p.archived)
  const unarchive = useApiMutation('platforms', 'update', {
    successMessage: 'Платформа знову в меню'
  })
  // Sidebar «Архів · N» links to /freelance#archived.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#archived' && archived.length)
      document
        .getElementById('archived')
        ?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  }, [hash, archived.length])
  const goals = goalsQ.data ?? []
  const stats = statsQ.data
  const stale = staleQ.data ?? []
  const active = activeQ.data ?? []
  const month = monthQ.data
  const [now] = useState(() => Date.now())

  const contracts = active.filter((p) => p.platformId)
  // Archived platforms too: their proposals still show up in the funnel and the follow-ups.
  const platformName = (id: string | null): string | undefined =>
    allPlatforms.find((p) => p.id === id)?.name
  const withCredits = platformList.filter((p) => p.creditsName)
  // The funnel counts archived platforms as well, so the column follows all of them, not only the menu.
  const creditPlatforms = allPlatforms.filter((p) => p.creditsName)
  const showCredits = creditPlatforms.length > 0
  const paysCredits = (platformId: string): boolean =>
    creditPlatforms.some((p) => p.id === platformId)
  const go = (platformId: string): void => void navigate(`/freelance/p/${platformId}?tab=stats`)
  const netEntries = Object.entries(month?.net ?? {}) as [Currency, number][]
  const totals = stats?.totals
  const [moneyTile, funnelCard] = gridRow([4, 8])
  const [staleCard, creditsCard] = gridRow([6, 6])

  return (
    <Page>
      <PageHeader
        title="Фриланс"
        subtitle="Цілі, воронка за 30 днів і те, що потребує уваги."
        actions={<NewProposalAction platforms={platformList} />}
      />
      <PageBody>
        {skeleton ? (
          <BodySkeleton kind="overview" />
        ) : (
          <PageGrid className="stagger">
            {/* Money and contracts */}
            <StatTile
              tone="ink"
              className={moneyTile}
              label="На руки цього місяця"
              value={
                netEntries.length ? (
                  <div className="flex flex-col gap-1">
                    {netEntries.map(([cur, v]) => (
                      <MoneyValue key={cur} amount={v} currency={cur} />
                    ))}
                  </div>
                ) : (
                  <EmptyValue className="text-ink-muted">Оплат цього місяця ще немає</EmptyValue>
                )
              }
              hint={
                contracts.length > 0
                  ? `${contracts.length} ${plural(contracts.length, [
                      'активний контракт',
                      'активні контракти',
                      'активних контрактів'
                    ])}`
                  : undefined
              }
            />

            <Card className={funnelCard}>
              <CardHeader>
                <CardTitle>Воронка за 30 днів</CardTitle>
                {stats?.avgReplyHours != null && (
                  <CardDescription>
                    Клієнти відповідають у середньому {fmtReplyTime(stats.avgReplyHours)}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                {!stats || stats.byPlatform.length === 0 ? (
                  <p className="text-body text-muted-foreground">
                    За останні 30 днів відгуків не було.
                  </p>
                ) : (
                  <FunnelTable
                    rows={stats.byPlatform}
                    totals={totals}
                    showCredits={showCredits}
                    paysCredits={paysCredits}
                    onOpen={go}
                  />
                )}
              </CardContent>
            </Card>

            {/* Attention */}
            <Card className={staleCard}>
              <CardHeader>
                <CardTitle>Час нагадати</CardTitle>
                <CardDescription>Відгуки без відповіді понад 3 дні.</CardDescription>
              </CardHeader>
              <CardContent>
                {stale.length === 0 ? (
                  <p className="text-body text-muted-foreground">Нікого не треба наздоганяти.</p>
                ) : (
                  <StaleList
                    items={stale}
                    platformName={platformName}
                    now={now}
                    onOpen={(p) =>
                      navigate(`/freelance/p/${p.platformId}?tab=proposals&open=${p.id}`)
                    }
                  />
                )}
              </CardContent>
            </Card>

            <Card className={creditsCard}>
              <CardHeader>
                <CardTitle>Баланс кредитів</CardTitle>
                <CardDescription>Попередження, коли лишилося менше {LOW_CREDITS}.</CardDescription>
              </CardHeader>
              <CardContent>
                {withCredits.length === 0 ? (
                  <p className="text-body text-muted-foreground">
                    На жодній платформі немає платних відгуків.
                  </p>
                ) : (
                  <ItemGroup className="gap-1.5">
                    {withCredits.map((p) => (
                      <CreditsRow key={p.id} platform={p} />
                    ))}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>

            {/* Goals */}
            <div className="col-span-12 pt-2">
              <SectionLabel
                action={
                  <Button variant="soft" size="xs" onClick={() => navigate('/freelance/goals')}>
                    Усі цілі <ArrowRight />
                  </Button>
                }
              >
                Цілі
              </SectionLabel>
            </div>
            {goals.length === 0 ? (
              <Card className="col-span-12">
                <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  <p className="text-body text-muted-foreground">
                    Поставте ціль — наприклад, 10 відгуків на тиждень.
                  </p>
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => navigate('/freelance/goals?new=1')}
                  >
                    <Plus /> Поставити ціль
                  </Button>
                </CardContent>
              </Card>
            ) : (
              goals.map((g) => (
                <div key={g.id} className={gridTile(4)}>
                  <OverviewGoal g={g} platformName={platformName(g.platformId)} />
                </div>
              ))
            )}

            {archived.length > 0 && (
              <ArchivedPlatforms
                platforms={archived}
                onOpen={(id) => navigate(`/freelance/p/${id}`)}
                onRestore={(id) => unarchive.mutate({ id, patch: { archived: false } })}
              />
            )}
          </PageGrid>
        )}
      </PageBody>
    </Page>
  )
}
