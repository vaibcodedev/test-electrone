import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { DebtDirection } from '@shared/domain/debts'
import { useApi, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { TitleCount } from '@/components/common/data/title-count'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { VirtualList } from '@/components/common/data/virtual-list'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { Button } from '@/components/ui/button'
import { SHORT_WINDOW_HIDDEN } from '@/components/common/data/stat-tile'
import { cn } from '@/lib/utils'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { DebtDialog } from '../components/debt-dialog'
import { DebtDetail } from '../components/debt-detail'
import { DebtRow } from '../components/debt-row'
import { DebtsSummary } from '../components/debts-summary'
import { DEBT_ROWS } from '../model/skeleton'
import { DIRECTION_LABEL } from '../model/labels'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

type StatusFilter = 'open' | 'closed'

const DEBT_FORMS: [string, string, string] = ['борг', 'борги', 'боргів']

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
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi(
    'debts',
    'list',
    {
      direction,
      status: status ?? 'open',
      search: q || undefined
    },
    { empty: baseEmpty }
  )
  const { data: summary } = useApi('debts', 'summary')
  const openRecord = useInPlaceApi('debts', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (d: ItemOf<'debts', 'list'>, active: boolean): ReactElement => (
      <DebtRow debt={d} active={active} onOpen={() => setOpen(d.id)} />
    ),
    [setOpen]
  )
  const dialog = useEditDialog<true>()
  const filtered = !!direction || !!status || !!search.trim()
  const emptyBase = baseEmpty || (!!summary && summary.count + summary.closedCount === 0)
  const n = list.items.length
  // The count stands beside the title (one line less above the list); an empty base gets the section's purpose.
  const counted = (filtered && !list.isLoading) || n > 0
  const title = useMemo(
    () =>
      counted ? (
        <>
          Борги
          <TitleCount n={n} hasMore={list.hasMore} forms={DEBT_FORMS} />
        </>
      ) : (
        'Борги'
      ),
    [counted, n, list.hasMore]
  )
  const { openWith } = dialog

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <Button variant="lime" onClick={() => openWith(true)}>
        <Plus /> Новий борг
      </Button>
    ),
    [openWith]
  )
  // Totals of open debts: hidden over an empty base and when nothing is open (all of them closed). While a debt is
  // open they stay on a tall window (the list under them used to jump up by their height on each opening) and give
  // the record their height on a short one (at 768 they pushed it over the page; it shows its own balance). Only
  // whether one is open counts: switching A → B keeps the header as it was.
  const hasOpen = !!open
  const summaryShown = !emptyBase && (!summary || summary.count > 0)
  // Its own memo: opening a debt changes only the wrapper's class, the tiles and the filter row stay as they were.
  const totals = useMemo(
    () =>
      summaryShown && (
        <div className={cn(hasOpen && SHORT_WINDOW_HIDDEN)}>
          <DebtsSummary summary={summary} />
        </div>
      ),
    [hasOpen, summary, summaryShown]
  )
  const filters = useMemo(
    () => (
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
                label="Статус"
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
    ),
    [direction, emptyBase, filtered, search, status, summary]
  )
  // One element for the header's slot: A → B keeps it (PageHeader is memo), opening or closing a debt redraws only
  // the totals' wrapper.
  const toolbar = useMemo(
    () => (
      <>
        <HubTabs hub="finance" />
        {totals}
        {filters}
      </>
    ),
    [filters, totals]
  )
  return (
    <Page>
      <PageHeader
        title={title}
        // Only over the empty base: a subtitle shown while loading and gone after it made the page jump.
        subtitle={
          emptyBase ? 'Що винні ви й що винні вам. Кожен борг — у своїй валюті.' : undefined
        }
        actions={actions}
      >
        {toolbar}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col gap-3">
        <MasterDetail
          list={
            <VirtualList
              className="-ml-1 -mr-3 px-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(d) => d.id}
              estimateSize={DEBT_ROWS.height}
              gap={DEBT_ROWS.gap}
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
              renderItem={renderItem}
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
