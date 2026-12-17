import { useState } from 'react'
import { Plus } from 'lucide-react'
import { naturalCompare } from '@shared/natural-sort'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { capitalize } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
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
  const { data: sample = [] } = useApi('cases', 'list', { limit: 500 })
  const q = useDebounced(search.trim())
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = { search: q || undefined, niche }
  const list = useInfiniteApi('cases', 'list', query, { empty: baseEmpty })
  const create = useApiMutation('cases', 'create', { onSuccess: (c) => setOpen(c.id) })
  const openRecord = useInPlaceApi('cases', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  const niches = [...new Set(sample.map((c) => c.niche).filter(Boolean))].sort(naturalCompare)
  const add = (): void => create.mutate({ title: 'Новий кейс' })
  const filterHint = [
    search.trim() && `За запитом «${search.trim()}»`,
    niche && `з типом «${niche}»`
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Page>
      <PageHeader
        title="Портфоліо"
        subtitle="Кейси: завдання, що зроблено, результат, скриншоти й англійський текст для профілю та відгуків."
        actions={
          <>
            <CopyJsonButton
              what="Кейси"
              disabled={!list.items.length}
              // The whole filtered list, fetched on click — not just the pages loaded so far.
              getData={async () => (await api.cases.list(query)).map(caseJson)}
            />
            <ImportButton kind="case" onImported={(id) => id && setOpen(id)} />
            <Button variant="lime" onClick={add}>
              <Plus /> Кейс
            </Button>
          </>
        }
      >
        {/* Nothing to filter or search on an empty base: the row keeps its place unseen. */}
        <FilterBar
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
          trailing={
            <SearchInput value={search} onChange={setSearch} placeholder="Шукати в кейсах" />
          }
        />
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
                    hint="Додайте завершений проєкт — знадобиться для відгуків і профілю."
                    cta={{ label: 'Додати кейс', icon: Plus, onClick: add }}
                  />
                ))
              }
              tiles={{
                ...CASE_TILES,
                render: (c) => (
                  <CaseTile c={c} active={c.id === open} onOpen={() => setOpen(c.id)} />
                )
              }}
              rows={{
                estimateSize: CASE_ROWS.height,
                gap: CASE_ROWS.gap,
                render: (c) => <CaseRow c={c} active={c.id === open} onOpen={() => setOpen(c.id)} />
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
