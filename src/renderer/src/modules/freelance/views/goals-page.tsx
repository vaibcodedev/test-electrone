import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import { useApi, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { fmtNumber } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { SectionLabel } from '@/components/common/data/section-label'
import { GoalCard } from '../components/goals/goal-card'
import { useNewParam } from '@/hooks/nav/use-new-param'
import { formatGoalValue, goalTitle } from '../model/goal-format'
import { GoalDialog } from '../components/goals/goal-dialog'
import { GoalMenu } from '../components/goals/goal-menu'

export function GoalsPage(): ReactElement {
  const { data: progress = [], isLoading: progressLoading } = useApi('goals', 'progress')
  const query = useInPlaceApi('goals', 'list')
  const { data: goals = [], isLoading } = query
  const { data: platformList = [] } = useApi('platforms', 'list')
  const [createOpen, setCreateOpen] = useState(false)
  // «Поставити ціль» on the overview lands here with ?new=1.
  useNewParam(() => setCreateOpen(true))
  const platformName = (id: string | null): string | undefined =>
    platformList.find((p) => p.id === id)?.name
  const platformCurrency = (id: string | null): Currency | undefined =>
    platformList.find((p) => p.id === id)?.currency
  const inactive = goals.filter((g) => !g.active)

  return (
    <Page>
      <PageHeader
        title="Цілі"
        subtitle="Тижневі й місячні цілі за відгуками, відповідями, контрактами й доходом."
        actions={
          <Button variant="lime" onClick={() => setCreateOpen(true)}>
            <Plus /> Ціль
          </Button>
        }
      />
      <GoalDialog open={createOpen} onOpenChange={setCreateOpen} />
      <PageBody className="flex flex-col gap-6">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити цілі" onRetry={query.retry} />
        ) : !isLoading && goals.length === 0 ? (
          <EmptyState
            illustration="target"
            title="Цілей поки немає"
            hint="Наприклад: 10 відгуків на тиждень або 3 000 USD на руки за місяць."
            cta={{ label: 'Поставити ціль', icon: Plus, onClick: () => setCreateOpen(true) }}
          />
        ) : progress.length > 0 ? (
          <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
            {progress.map((g) => {
              const goal = goals.find((x) => x.id === g.id)
              return (
                <GoalCard
                  key={g.id}
                  g={g}
                  platformName={platformName(g.platformId)}
                  actions={goal && <GoalMenu goal={goal} />}
                />
              )
            })}
          </div>
        ) : (
          !progressLoading &&
          inactive.length > 0 && (
            <p className="text-body text-muted-foreground">
              Усі цілі на паузі — продовжте потрібну в меню ⋯.
            </p>
          )
        )}
        {inactive.length > 0 && (
          <section className="flex flex-col gap-2">
            <SectionLabel>На паузі</SectionLabel>
            {/* Quieter by colour, not by opacity: a faded row fell below 4.5:1. */}
            {inactive.map((g) => (
              <Card key={g.id} className="flex-row items-center gap-3 px-5 py-3">
                <span className="flex-1 truncate text-body text-muted-foreground">
                  {goalTitle(g)}
                </span>
                <span className="text-caption text-muted-foreground">
                  ціль{' '}
                  {g.metric === 'net_income' && g.platformId === null
                    ? fmtNumber(g.target)
                    : formatGoalValue(g.metric, g.target, platformCurrency(g.platformId))}
                </span>
                <GoalMenu goal={g} />
              </Card>
            ))}
          </section>
        )}
      </PageBody>
    </Page>
  )
}
