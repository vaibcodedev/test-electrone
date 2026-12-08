import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { Debt, DebtDirection } from '@shared/domain/debts'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { useApi, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { fmtMoney, fmtMoneyCompact, fmtDay } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { moneyEntries } from '@/lib/format/money'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { MoneyLines } from '@/components/common/data/money-value'
import { ListItem } from '@/components/common/data/list-item'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { VirtualList } from '@/components/common/data/virtual-list'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { DebtDialog } from '../components/debt-dialog'
import { DebtDetail } from '../components/debt-detail'
import { debtMenu } from '../model/menu'
import { nextLine } from '../model/debt-line'
import { StatusBadge } from '../components/status-badge'
import { DIRECTION_LABEL, KIND_LABEL } from '../model/labels'

type StatusFilter = 'open' | 'closed'

function SummaryCell({
  label,
  value,
  empty
}: {
  label: string
  value: MoneyByCurrency
  empty: string
}): ReactElement {
  // One line per currency (as «Борги» on the overview): joined in one line, 3–5 currencies ended with «…».
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-surface px-4 py-2.5">
      <span className="text-caption text-muted-foreground">{label}</span>
      <MoneyLines
        value={value}
        compact
        emptyLabel={empty}
        className={cn('text-body', moneyEntries(value).length && 'font-semibold')}
      />
    </div>
  )
}

/**
 * Totals of open debts in one compact strip (the record beside the list needs the height): what I owe, what I'm owed,
 * what is left to pay this month and the nearest payment.
 */
function Summary(): ReactElement | null {
  const { data } = useApi('debts', 'summary')
  if (!data || data.count === 0) return null
  const next = data.next
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @3xl:grid-cols-4">
        <SummaryCell label="Я винен" value={data.owe} empty="нічого" />
        <SummaryCell label="Мені винні" value={data.owed} empty="нічого" />
        <SummaryCell
          label="До сплати цього місяця"
          value={data.dueThisMonth}
          empty={moneyEntries(data.owe).length ? 'усе сплачено' : 'нічого'}
        />
        <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-surface px-4 py-2.5">
          <span className="text-caption text-muted-foreground">Найближчий платіж</span>
          {/* The sum and the date are never cut (at 1280 the date ended in «листоп…»): in a narrow cell the date
              wraps under the sum, only the debt's name is shortened. */}
          <span
            className="flex min-w-0 flex-wrap gap-x-1 text-body"
            title={next ? next.title : undefined}
          >
            {next ? (
              <>
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {next.amount
                    ? `≈ ${fmtMoneyCompact(next.amount, next.currency)}`
                    : fmtDay(next.at)}
                </span>
                {!!next.amount && (
                  <span className="whitespace-nowrap text-muted-foreground">
                    · {fmtDay(next.at)}
                  </span>
                )}
                <span className="min-w-0 flex-1 basis-16 truncate text-muted-foreground">
                  · {next.title}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">немає</span>
            )}
          </span>
          {/* Under the line, not beside the label: the label wrapped on a quarter-width cell. */}
          {next?.overdue && (
            <Badge variant="destructive" className="w-fit">
              Прострочено
            </Badge>
          )}
        </div>
      </div>
    </div>
  )
}

function DebtRow({
  debt: d,
  active,
  onOpen
}: {
  debt: Debt
  active: boolean
  onOpen: () => void
}): ReactElement {
  const line = nextLine(d)
  return (
    <ListItem active={active} onClick={onOpen} menu={bindMenu(debtMenu, d, { onOpen })}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-start gap-1.5">
            <div className="line-clamp-2 min-w-0 text-body font-medium">{d.title}</div>
            <FavoriteMark entity={{ type: 'debt', id: d.id }} onInk={active} className="mt-0.5" />
          </div>
          <div
            className={cn('mt-1 text-caption', active ? 'text-ink-muted' : 'text-muted-foreground')}
          >
            {[DIRECTION_LABEL[d.direction], KIND_LABEL[d.kind].toLowerCase(), line]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className="text-body font-semibold tabular-nums"
            title={fmtMoney(d.balance, d.currency)}
          >
            {fmtMoneyCompact(Math.abs(d.balance), d.currency)}
          </span>
          <StatusBadge debt={d} active={active} />
        </div>
      </div>
    </ListItem>
  )
}

/**
 * Фінанси › Борги: open debts by the nearest payment, closed ones on their own chip; the record opens beside the list
 * (?open=). Totals are per currency and never converted.
 */
export function DebtsPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const [direction, setDirection] = useState<DebtDirection | undefined>()
  const [status, setStatus] = useState<StatusFilter | undefined>()
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('debts', 'list', {
    direction,
    status: status ?? 'open',
    search: q || undefined
  })
  const { data: summary } = useApi('debts', 'summary')
  const openRecord = useInPlaceApi('debts', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  const dialog = useEditDialog<true>()
  const filtered = !!direction || !!status || !!search.trim()
  const emptyBase = !!summary && summary.count + summary.closedCount === 0

  return (
    <Page>
      <PageHeader
        title="Борги"
        subtitle="Що винні ви й що винні вам. Кожен борг — у своїй валюті."
        actions={
          <Button variant="lime" onClick={() => dialog.openWith(true)}>
            <Plus /> Новий борг
          </Button>
        }
      >
        <HubTabs hub="finance" />
        <FilterBar
          emptyBase={emptyBase && !filtered}
          chips={
            <>
              <FilterChips
                label="Хто кому"
                options={[
                  { value: 'owe', label: DIRECTION_LABEL.owe },
                  { value: 'owed', label: DIRECTION_LABEL.owed }
                ]}
                value={direction}
                onChange={setDirection}
              />
              {/* Only once something is closed: «Відкриті» alone would be a chip with nothing to switch to. */}
              {(!!summary?.closedCount || status === 'closed') && (
                <FilterChips
                  tone="neutral"
                  label="Стан"
                  options={[
                    { value: 'open' as const, label: 'Відкриті' },
                    { value: 'closed' as const, label: 'Закриті', count: summary?.closedCount }
                  ]}
                  value={status ?? 'open'}
                  onChange={(v) => setStatus(v === 'closed' ? 'closed' : undefined)}
                />
              )}
            </>
          }
          trailing={<SearchInput value={search} onChange={setSearch} placeholder="Шукати борг" />}
        />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col gap-3">
        {!emptyBase && <Summary />}
        <MasterDetail
          list={
            <VirtualList
              className="-mx-1 px-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(d) => d.id}
              estimateSize={76}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              error={list.isError}
              onRetry={() => void list.refetch()}
              empty={
                list.showEmpty &&
                (emptyBase && !filtered ? (
                  <EmptyState
                    illustration="money"
                    title="Боргів поки немає"
                    hint="Запишіть кредитку, розстрочку чи гроші, позичені в друга, — Vault порахує залишок, відсотки й коли борг закриється."
                    cta={{ label: 'Додати борг', icon: Plus, onClick: () => dialog.openWith(true) }}
                  />
                ) : filtered ? (
                  <NoResults
                    hint={
                      search.trim()
                        ? `За запитом «${search.trim()}» боргів немає.`
                        : status === 'closed'
                          ? 'Закритих боргів немає.'
                          : 'Таких боргів немає.'
                    }
                    onReset={() => {
                      setSearch('')
                      setDirection(undefined)
                      setStatus(undefined)
                    }}
                  />
                ) : (
                  <EmptyState
                    illustration="money"
                    title="Відкритих боргів немає"
                    hint="Усі борги закрито. Закриті — на чипі «Закриті»."
                  />
                ))
              }
              renderItem={(d) => (
                <DebtRow debt={d} active={d.id === open} onOpen={() => setOpen(d.id)} />
              )}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : current && current.id === open ? (
              <DebtDetail key={current.id} debt={current} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
      {dialog.editing && (
        <DebtDialog
          key={dialog.key}
          open={dialog.open}
          onOpenChange={dialog.setOpen}
          onCreated={(d) => setOpen(d.id)}
        />
      )}
    </Page>
  )
}
