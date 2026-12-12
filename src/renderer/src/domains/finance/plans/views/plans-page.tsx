import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Plus, Wallet } from 'lucide-react'
import type { Plan, PlanContext } from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { useBaseEmpty, useApiMutation, useInfiniteApi } from '@/api/query'
import { cn } from '@/lib/utils'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { ListItem } from '@/components/common/data/list-item'
import { LoadError } from '@/components/common/feedback/load-error'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { VirtualList } from '@/components/common/data/virtual-list'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { BalancesDialog } from '../components/balances-dialog'
import { PLAN_ROWS } from '../model/skeleton'
import { KIND_LABEL, money, monthText, startsLater, STATUS } from '../model/labels'
import { planMenu } from '../model/menu'
import { PlanDetail } from '../components/plan-detail'
import { PlanDialog } from '../components/plan-dialog'
import { useForecast, usePlanOptions } from '../hooks/use-forecast'

/** What the forecast lacks to be worth anything: said with a way to fix it. */
function gapsOf(ctx: PlanContext): { text: string; action: string; to: string }[] {
  const out: { text: string; action: string; to: string }[] = []
  const anyIncome =
    ctx.regularIncomes.length > 0 ||
    !!ctx.settings.incomeOwn ||
    ctx.incomeHistory.some((h) => Object.keys(h.contracts).length || Object.keys(h.oneOff).length)
  if (!anyIncome)
    out.push({
      text: 'Доходів немає: ні регулярних, ні оплат за останні місяці.',
      action: 'Додати дохід',
      to: '/finance/income'
    })
  if (!ctx.livingLimits.length)
    out.push({
      text: 'Лімітів на життя немає: без них план вважає, що їжа й транспорт нічого не коштують.',
      action: 'Задати ліміти',
      to: '/finance/expenses'
    })
  return out
}

function Gaps({ ctx, inCard }: { ctx: PlanContext; inCard?: boolean }): ReactElement | null {
  const navigate = useNavigate()
  const gaps = gapsOf(ctx)
  if (!gaps.length) return null
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Чого бракує для розрахунку">
      {gaps.map((g) => (
        <li
          key={g.to}
          className={cn(
            'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-4 py-2.5 text-left',
            inCard ? 'bg-foreground/5' : 'bg-surface'
          )}
        >
          <span className="min-w-0 flex-1 text-body">{g.text}</span>
          <Button variant={inCard ? 'soft' : 'subtle'} size="sm" onClick={() => navigate(g.to)}>
            {g.action} <ArrowRight />
          </Button>
        </li>
      ))}
    </ul>
  )
}

function PlanRow({
  plan: p,
  index,
  result: r,
  month,
  active,
  onOpen,
  onUp,
  onDown
}: {
  plan: Plan
  index: number
  result: PlanResult | undefined
  month: string
  active: boolean
  onOpen: () => void
  onUp?: () => void
  onDown?: () => void
}): ReactElement {
  const status = r ? STATUS[r.status] : null
  const ink = active ? 'bg-ink-foreground/12 text-ink-foreground' : undefined
  const perMonth =
    r && r.monthly > 0 && (r.status === 'fits' || r.status === 'short')
      ? `${r.kind === 'payoff' ? '+' : ''}${money(r.monthly, r.currency)} / міс`
      : null
  return (
    <ListItem
      active={active}
      onClick={onOpen}
      menu={bindMenu(planMenu, p, { onOpen, onUp, onDown })}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-px min-w-5 shrink-0 text-body tabular-nums',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
          title="Пріоритет"
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          {/* The verdict top right, as on the overview and in the debts list; the meta keeps the whole width. */}
          <div className="flex min-w-0 items-start gap-1.5">
            <div className="line-clamp-2 min-w-0 text-body font-medium">{p.title}</div>
            <FavoriteMark
              entity={{ type: 'finplan', id: p.id }}
              onInk={active}
              className="mt-0.5"
            />
            {status && (
              <Badge
                variant={active ? 'soft' : status.variant}
                className={cn(
                  'ml-auto h-auto max-w-36 shrink-0 text-center whitespace-normal',
                  ink
                )}
              >
                {status.label}
              </Badge>
            )}
          </div>
          <div
            className={cn('mt-1 text-caption', active ? 'text-ink-muted' : 'text-muted-foreground')}
          >
            {[
              KIND_LABEL[p.kind],
              startsLater(p, month) ? `стартує з ${monthText(p.startMonth)}` : null,
              `до ${monthText(p.deadline)}`,
              perMonth
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>
    </ListItem>
  )
}

/**
 * Фінанси › Фінплани: plans by priority on the left, the open one's answer on the right (?open=). The answer is
 * computed here from the finances (shared engine), never stored.
 */
export function PlansPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const list = useInfiniteApi('plans', 'list', {}, { empty: useBaseEmpty('finplan') })
  const fc = useForecast()
  const dialog = useEditDialog<true>()
  const [balances, setBalances] = useState(false)
  const reorder = useApiMutation('plans', 'reorder')
  const ctx = fc.data
  const f: PlanForecast | null = fc.forecast
  const order = ctx?.plans.map((p) => p.id) ?? []
  const move = (id: string, delta: -1 | 1): (() => void) | undefined => {
    const i = order.indexOf(id)
    const j = i + delta
    if (i < 0 || j < 0 || j >= order.length) return undefined
    return () => {
      const next = [...order]
      ;[next[i], next[j]] = [next[j], next[i]]
      reorder.mutate(next)
    }
  }
  const current = ctx?.plans.find((p) => p.id === open) ?? null
  const result = f?.plans.find((r) => r.id === open)
  const { options, pending: optionsPending } = usePlanOptions(
    ctx,
    open,
    result?.status === 'short' || result?.status === 'past'
  )
  const emptyBase = !!ctx && ctx.plans.length === 0

  return (
    <Page>
      <PageHeader
        title="Фінплани"
        // Only over the empty base, as on every tab of the hub: a line on some tabs and not on others made the tabs jump.
        // With plans, «≈» is explained by «Як пораховано» of the open plan.
        subtitle={
          emptyBase
            ? 'Чи встигаєте відкласти суму чи закрити борги — і що змінити, якщо ні. Рахує застосунок з ваших доходів, платежів і боргів, приблизно (≈).'
            : undefined
        }
        actions={
          <>
            <Button variant="soft" onClick={() => setBalances(true)}>
              <Wallet /> Скільки є зараз
            </Button>
            <Button variant="lime" onClick={() => dialog.openWith(true)}>
              <Plus /> Новий план
            </Button>
          </>
        }
      >
        <HubTabs hub="finance" />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col gap-3">
        {fc.failed ? (
          <LoadError title="Не вдалося порахувати плани" onRetry={fc.retry} />
        ) : (
          <>
            {ctx && !emptyBase && <Gaps ctx={ctx} />}
            <MasterDetail
              list={
                <VirtualList
                  className="-ml-1 -mr-3 px-1"
                  activeKey={open}
                  items={list.items}
                  loading={list.isLoading}
                  getKey={(p) => p.id}
                  estimateSize={PLAN_ROWS.height}
                  hasMore={list.hasMore}
                  loadingMore={list.loadingMore}
                  onLoadMore={list.loadMore}
                  error={list.isError}
                  onRetry={() => void list.refetch()}
                  empty={
                    list.showEmpty && (
                      <EmptyState
                        // Wider than the usual max-w-sm: the hints beside their buttons wrapped into 3–4 lines.
                        className="*:data-[slot=empty-content]:max-w-xl"
                        illustration="3d-coin"
                        title="Планів поки немає"
                        hint="«Відкласти 200 000 ₴ за 8 місяців», «закрити борги за 2 місяці», подушка на 3 місяці — Vault порахує з ваших доходів, платежів і боргів, чи встигаєте, і що змінити, якщо ні."
                        cta={{
                          label: 'Створити план',
                          icon: Plus,
                          onClick: () => dialog.openWith(true)
                        }}
                        action={
                          ctx && (
                            <div className="w-full">
                              <Gaps ctx={ctx} inCard />
                            </div>
                          )
                        }
                      />
                    )
                  }
                  renderItem={(p) => (
                    <PlanRow
                      plan={p}
                      index={order.indexOf(p.id)}
                      result={f?.plans.find((r) => r.id === p.id)}
                      month={ctx?.month ?? ''}
                      active={p.id === open}
                      onOpen={() => setOpen(p.id)}
                      onUp={move(p.id, -1)}
                      onDown={move(p.id, 1)}
                    />
                  )}
                />
              }
              detail={
                current && result && f && ctx ? (
                  <PlanDetail
                    key={current.id}
                    plan={current}
                    result={result}
                    forecast={f}
                    ctx={ctx}
                    options={options}
                    optionsPending={optionsPending}
                    onClose={() => setOpen(null)}
                    onUp={move(current.id, -1)}
                    onDown={move(current.id, 1)}
                  />
                ) : null
              }
            />
          </>
        )}
      </PageBody>
      {dialog.editing && (
        <PlanDialog
          key={dialog.key}
          open={dialog.open}
          onOpenChange={dialog.setOpen}
          onCreated={(p) => setOpen(p.id)}
        />
      )}
      <BalancesDialog open={balances} onOpenChange={setBalances} />
    </Page>
  )
}
