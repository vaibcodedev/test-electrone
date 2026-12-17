import { useState, type ReactElement } from 'react'
import { Bug, Plus } from 'lucide-react'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { ViewToggle } from '@/components/common/data/view-toggle'
import { useCollectionView } from '@/hooks/ui/use-collection-view'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Button } from '@/components/ui/button'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { bindMenu } from '@/components/common/record-menu'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { fixMenu } from '../model/menu'
import { fixJson } from '../model/fix-json'
import {
  RESOLVED_FILTER_LABEL,
  RESOLVED_FILTERS,
  VIEW_KEY,
  type ResolvedFilter
} from '../model/constants'
import { ROW_HEIGHT } from '../model/skeleton'
import { FixDetail } from '../components/fix-detail'
import { FixRow } from '../components/fix-row'
import { FixTile } from '../components/fix-tile'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function FixesPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [resolved, setResolved] = useState<ResolvedFilter | undefined>()
  const [openId, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const q = useDebounced(search.trim())
  const base = { search: q || undefined, tagId, favorite: favorite || undefined }
  // Chip counters come from the server under the same search and tag; the rendered list is paged + virtualized.
  const { data: stateCounts } = useApi('fixes', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = { ...base, resolved: resolved ? resolved === 'resolved' : undefined }
  const list = useInfiniteApi('fixes', 'list', query, { empty: baseEmpty })
  const openRecord = useInPlaceApi('fixes', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  const create = useApiMutation('fixes', 'create')

  const stateChips = presentChips(
    RESOLVED_FILTERS,
    { open: stateCounts?.open ?? 0, resolved: stateCounts?.resolved ?? 0 },
    (v) => RESOLVED_FILTER_LABEL[v],
    resolved
  )
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || resolved || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setResolved(undefined)
  }

  const createNew = async (): Promise<void> => {
    if (create.isPending) return
    try {
      const created = await create.mutateAsync({ title: 'Нова помилка', resolved: false })
      setOpen(created.id)
    } catch {
      // useApiMutation has already shown the error toast; there is nothing to open.
    }
  }

  return (
    <Page>
      <PageHeader
        title="Фікси"
        subtitle="Що зламалося і як це виправити — щоб удруге не шукати."
        actions={
          <>
            {!emptyBase && <ViewToggle value={view} onChange={setView} />}
            <CopyJsonButton
              what="Фікси"
              disabled={!list.items.length}
              // The whole filtered list, fetched on click — not just the pages loaded so far.
              getData={async () => (await api.fixes.list(query)).map(fixJson)}
            />
            <ImportButton kind="fix" onImported={(id) => id && setOpen(id)} />
            <Button variant="lime" onClick={() => void createNew()} disabled={create.isPending}>
              <Plus /> Помилка
            </Button>
          </>
        }
      >
        <FilterBar
          emptyBase={emptyBase}
          chips={
            stateChips.length > 0 && (
              <FilterChips
                allLabel="Усі"
                value={resolved}
                onChange={setResolved}
                options={stateChips}
              />
            )
          }
          trailing={
            <>
              <FavoriteFilter type="fix" value={favorite} onChange={setFavorite} />
              <TagFilter entityType="fix" value={tagId} onChange={setTagId} />
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Текст помилки або рішення"
              />
            </>
          }
        />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualCollection
              className="-ml-1 -mr-3 px-1"
              view={view}
              source={list}
              getKey={(x) => x.id}
              activeKey={openId}
              empty={
                // Not over a placeholder page (keepPreviousData): no flash of the empty-base state after a reset.
                !list.isLoading &&
                !list.isPlaceholderData &&
                (filtered ? (
                  <NoResults
                    icon={Bug}
                    hint={noResultsHint(q, !!(tagId || resolved || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="tool"
                    title="Помилок поки немає"
                    hint="Запишіть наступну помилку разом із рішенням, і пошук знайде її за півроку."
                    cta={{ label: 'Записати помилку', icon: Plus, onClick: () => void createNew() }}
                  />
                ))
              }
              tiles={{
                ...TEXT_TILE,
                render: (f) => (
                  <FixTile
                    fix={f}
                    active={f.id === openId}
                    onOpen={() => setOpen(f.id)}
                    menu={bindMenu(fixMenu, f, { onOpen: () => setOpen(f.id) })}
                  />
                )
              }}
              rows={{
                estimateSize: ROW_HEIGHT,
                render: (f) => (
                  <FixRow
                    fix={f}
                    active={f.id === openId}
                    onOpen={() => setOpen(f.id)}
                    menu={bindMenu(fixMenu, f, { onOpen: () => setOpen(f.id) })}
                  />
                )
              }}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : openId && openItem ? (
              <FixDetail key={openItem.id} fix={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
