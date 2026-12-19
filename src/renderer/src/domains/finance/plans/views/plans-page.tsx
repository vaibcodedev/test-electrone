import { useCallback, useMemo, useState, type ReactElement } from 'react'
import { Plus, Wallet } from 'lucide-react'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { useBaseEmpty, useApiMutation, useInfiniteApi, type ItemOf } from '@/api/query'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { LoadError } from '@/components/common/feedback/load-error'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { VirtualList } from '@/components/common/data/virtual-list'
import { Button } from '@/components/ui/button'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { BalancesDialog } from '../components/balances-dialog'
import { PLAN_ROWS } from '../model/skeleton'
import { PlanDetail } from '../components/plan-detail'
import { PlanDialog } from '../components/plan-dialog'
import { PlanGaps } from '../components/plan-gaps'
import { PlanRow } from '../components/plan-row'
import { useForecast, usePlanOptions } from '../hooks/use-forecast'

/** Stable empty order (a fresh `[]` per render would draw every row again). */
const NO_ORDER: string[] = []

/**
 * Фінанси › Фінплани: plans by priority on the left, the open one's answer on the right (?open=). The answer is
 * computed here from the finances (shared engine), never stored.
 */
export function PlansPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const none = useBaseEmpty('finplan')
  const list = useInfiniteApi('plans', 'list', {}, { empty: none })
  const fc = useForecast()
  const dialog = useEditDialog<true>()
  const [balances, setBalances] = useState(false)
  const { mutate: reorder } = useApiMutation('plans', 'reorder')
  const ctx = fc.data
  const f: PlanForecast | null = fc.forecast
  const order = useMemo(() => ctx?.plans.map((p) => p.id) ?? NO_ORDER, [ctx])
  // «Вище» / «Нижче» of a plan: swaps it with its neighbour (none at the ends).
  const move = useCallback(
    (id: string, delta: -1 | 1): (() => void) | undefined => {
      const i = order.indexOf(id)
      const j = i + delta
      if (i < 0 || j < 0 || j >= order.length) return undefined
      return () => {
        const next = [...order]
        ;[next[i], next[j]] = [next[j], next[i]]
        reorder(next)
      }
    },
    [order, reorder]
  )
  const current = ctx?.plans.find((p) => p.id === open) ?? null
  const result = f?.plans.find((r) => r.id === open)
  const { options, pending: optionsPending } = usePlanOptions(
    ctx,
    open,
    result?.status === 'short' || result?.status === 'past'
  )
  const emptyBase = none || (!!ctx && ctx.plans.length === 0)
  const month = ctx?.month ?? ''

  // Kept between renders: opening another plan draws again only the two rows whose `active` changed.
  const renderRow = useCallback(
    (p: ItemOf<'plans', 'list'>, active: boolean): ReactElement => (
      <PlanRow
        plan={p}
        index={order.indexOf(p.id)}
        result={f?.plans.find((r) => r.id === p.id)}
        month={month}
        active={active}
        onOpen={() => setOpen(p.id)}
        onUp={move(p.id, -1)}
        onDown={move(p.id, 1)}
      />
    ),
    [f, month, move, order, setOpen]
  )
  const { openWith } = dialog
  // The header keeps its elements between renders: switching the open plan (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <Button variant="soft" onClick={() => setBalances(true)}>
          <Wallet /> Скільки є зараз
        </Button>
        <Button variant="lime" onClick={() => openWith(true)}>
          <Plus /> Новий план
        </Button>
      </>
    ),
    [openWith]
  )

  return (
    <Page>
      <PageHeader
        title="Фінплани"
        // Only over the empty base, as on every tab of the hub (with plans «Як пораховано» explains «≈»).
        subtitle={
          emptyBase
            ? 'Чи встигаєте відкласти суму чи закрити борги — і що змінити, якщо ні. Рахує застосунок з ваших доходів, платежів і боргів, приблизно (≈).'
            : undefined
        }
        actions={actions}
      >
        <HubTabs hub="finance" />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col gap-3">
        {fc.failed ? (
          <LoadError title="Не вдалося порахувати плани" onRetry={fc.retry} />
        ) : (
          <>
            {ctx && !emptyBase && <PlanGaps ctx={ctx} />}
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
                          onClick: () => openWith(true)
                        }}
                        action={
                          ctx && (
                            <div className="w-full">
                              <PlanGaps ctx={ctx} inCard />
                            </div>
                          )
                        }
                      />
                    )
                  }
                  renderItem={renderRow}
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
