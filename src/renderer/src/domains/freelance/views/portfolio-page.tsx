import { useMemo, useCallback, useState } from 'react'
import { naturalCompare } from '@shared/natural-sort'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { capitalize } from '@/lib/format/format'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { CaseTile } from '../components/portfolio/case-tile'
import { CaseRow } from '../components/portfolio/case-row'
import { CaseDetail } from '../components/portfolio/case-detail'
import { CASE_ROWS, CASE_TILES } from '../model/skeleton'
import { caseJson } from '../model/case-json'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function PortfolioPage(): React.ReactElement {
  const [open, setOpen] = useOpenParam()
  const [search, setSearch] = useState('')
  const [niche, setNiche] = useState<string | undefined>()
  // Niche chips come from a capped sample; the grid itself is paged on the server and virtualized.
  const { data: sample } = useApi('cases', 'list', { limit: 500 })
  const q = useDebounced(search.trim())
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = useMemo(() => ({ search: q || undefined, niche }), [q, niche])
  const list = useInfiniteApi('cases', 'list', query, { empty: baseEmpty })
  // Created from a typed title only (saveModel 'auto'): no empty «Новий кейс» in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('cases', 'create', {
    openInEdit: false
  })
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (c: ItemOf<'cases', 'list'>, active: boolean): React.ReactElement => (
      <CaseTile c={c} active={active} onOpen={() => setOpen(c.id)} />
    ),
    [setOpen]
  )
  const renderRow = useCallback(
    (c: ItemOf<'cases', 'list'>, active: boolean): React.ReactElement => (
      <CaseRow c={c} active={active} onOpen={() => setOpen(c.id)} />
    ),
    [setOpen]
  )
  const openRecord = useInPlaceApi('cases', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  const niches = useMemo(
    () => [...new Set((sample ?? []).map((c) => c.niche).filter(Boolean))].sort(naturalCompare),
    [sample]
  )
  const filterHint = [
    search.trim() && `За запитом «${search.trim()}»`,
    niche && `з типом «${niche}»`
  ]
    .filter(Boolean)
    .join(' ')

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <CopyJsonButton
          what="Кейси"
          disabled={!list.items.length}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.cases.list(query)).map(caseJson)}
        />
        <ImportButton kind="case" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [list.items.length, query, setOpen]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Новий кейс"
            placeholder="Новий кейс: назва й Enter"
            pending={creating}
            create={(title) => create({ title })}
            onCreated={setOpen}
          />
        }
        emptyBase={!search && !niche && list.showEmpty && !list.items.length}
        chips={
          niches.length > 0 && (
            <ValueFilter
              value={niche}
              onChange={setNiche}
              options={niches.map((n) => ({ value: n, label: n }))}
              allLabel="Усі типи"
              searchPlaceholder="Знайти тип…"
              resetLabel="Скинути тип"
            />
          )
        }
        trailing={<SearchInput value={search} onChange={setSearch} placeholder="Шукати в кейсах" />}
      />
    ),
    [create, creating, list.items.length, list.showEmpty, niche, niches, search, setOpen]
  )
  return (
    <Page>
      <PageHeader
        title="Портфоліо"
        subtitle="Кейси: завдання, що зроблено, результат, скриншоти й англійський текст для профілю та відгуків."
        actions={actions}
      >
        {/* Nothing to filter or search on an empty base: the row keeps its place unseen. */}
        {toolbar}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            // Tiles need the width: beside an open case the same cases stand as compact rows.
            <VirtualCollection
              className="-ml-1 -mr-3 px-1"
              view="tiles"
              source={list}
              activeKey={open}
              getKey={(c) => c.id}
              empty={
                list.showEmpty &&
                (search.trim() || niche ? (
                  <NoResults
                    hint={`${capitalize(filterHint)} кейсів немає.`}
                    onReset={() => {
                      setSearch('')
                      setNiche(undefined)
                    }}
                  />
                ) : (
                  <EmptyState
                    illustration="travel"
                    title="Кейсів поки немає"
                    hint="Напишіть назву завершеного проєкту в полі вище й натисніть Enter — знадобиться для відгуків і профілю."
                  />
                ))
              }
              tiles={{
                ...CASE_TILES,
                render: renderTile
              }}
              rows={{
                estimateSize: CASE_ROWS.height,
                gap: CASE_ROWS.gap,
                render: renderRow
              }}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : current && current.id === open ? (
              <CaseDetail key={current.id} c={current} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
