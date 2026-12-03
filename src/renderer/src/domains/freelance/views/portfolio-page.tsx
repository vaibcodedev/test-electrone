import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { capitalize } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CaseTile } from '../components/portfolio/case-tile'
import { CaseDetail } from '../components/portfolio/case-detail'

export function PortfolioPage(): React.ReactElement {
  const [open, setOpen] = useOpenParam()
  const [search, setSearch] = useState('')
  const [niche, setNiche] = useState<string | undefined>()
  // Niche chips come from a capped sample; the grid itself is paged on the server and virtualized.
  const { data: sample = [] } = useApi('cases', 'list', { limit: 500 })
  const q = useDebounced(search.trim())
  const list = useInfiniteApi('cases', 'list', { search: q || undefined, niche })
  const create = useApiMutation('cases', 'create', { onSuccess: (c) => setOpen(c.id) })
  const openRecord = useInPlaceApi('cases', 'get', open ?? '', { enabled: !!open })
  const current = openRecord.data
  const niches = [...new Set(sample.map((c) => c.niche).filter(Boolean))]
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
          <Button variant="lime" onClick={add}>
            <Plus /> Кейс
          </Button>
        }
      >
        {/* Nothing to filter or search on an empty base: the row comes with the first case. */}
        {(sample.length > 0 || search || niche) && (
          <FilterBar
            chips={
              niches.length > 0 && (
                <FilterChips
                  allLabel="Усі"
                  value={niche}
                  onChange={setNiche}
                  options={niches.map((n) => ({ value: n, label: n }))}
                />
              )
            }
            trailing={
              <SearchInput value={search} onChange={setSearch} placeholder="Шукати в кейсах" />
            }
          />
        )}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualGrid
              className="pr-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(c) => c.id}
              minColumnWidth={220}
              rowHeight={230}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              empty={
                !list.isLoading &&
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
              renderItem={(c) => (
                <CaseTile c={c} active={c.id === open} onOpen={() => setOpen(c.id)} />
              )}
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
