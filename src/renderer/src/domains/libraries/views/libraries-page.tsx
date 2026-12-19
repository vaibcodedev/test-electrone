import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { Package } from 'lucide-react'
import {
  LIBRARY_STATUS_LABEL,
  LIBRARY_STATUSES,
  type LibraryStatus
} from '@shared/domain/libraries'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { bindMenu } from '@/components/common/record-menu'
import { LIMITS } from '../model/constants'
import { TILES } from '../model/skeleton'
import { libraryMenu } from '../model/menu'
import { libraryJson } from '../model/library-json'
import { LibraryCard } from '../components/library-card'
import { LibraryDetail } from '../components/library-detail'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Stable empty counters while they load (a fresh `{}` per render would change the chips every time). */
const NO_COUNTS: Partial<Record<LibraryStatus, number>> = {}

export function LibrariesPage(): ReactElement {
  const [status, setStatus] = useState<LibraryStatus | undefined>()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [openId, setOpen] = useOpenParam()
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Chip counters come from the server under the same search and tag; the rendered grid is paged + virtualized.
  const { data: counts = NO_COUNTS } = useApi('libraries', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi('libraries', 'list', { ...base, status }, { empty: baseEmpty })
  const openRecord = useInPlaceApi('libraries', 'get', openId ?? '', { enabled: !!openId })
  // Beside an open record the cards are compact.
  const compact = !!openId
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (l: ItemOf<'libraries', 'list'>, active: boolean): ReactElement => (
      <LibraryCard
        lib={l}
        active={active}
        compact={compact}
        onOpen={() => setOpen(l.id)}
        menu={bindMenu(libraryMenu, l, { onOpen: () => setOpen(l.id) })}
      />
    ),
    [setOpen, compact]
  )
  const openItem = openRecord.data
  // Created from a typed title only (saveModel 'auto'): no empty draft in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('libraries', 'create', {
    openInEdit: false
  })

  const statusChips = useMemo(
    () => presentChips(LIBRARY_STATUSES, counts, (s) => LIBRARY_STATUS_LABEL[s], status),
    [counts, status]
  )
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || status || favorite)
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setStatus(undefined)
  }

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <CopyJsonButton
          what="Бібліотеки"
          disabled={!list.items.length}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.libraries.list({ ...base, status })).map(libraryJson)}
        />
        <ImportButton kind="library" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [base, list.items.length, setOpen, status]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Нова бібліотека"
            placeholder="Нова бібліотека: назва пакета й Enter"
            maxLength={LIMITS.name}
            pending={creating}
            create={(name) => create({ name, status: status ?? 'want' })}
            onCreated={setOpen}
          />
        }
        emptyBase={!search && !filtered && list.showEmpty && !list.items.length}
        chips={
          statusChips.length > 0 && (
            <FilterChips allLabel="Усі" value={status} onChange={setStatus} options={statusChips} />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="library" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="library" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Назва або призначення" />
          </>
        }
      />
    ),
    [
      create,
      creating,
      favorite,
      filtered,
      list.items.length,
      list.showEmpty,
      search,
      setOpen,
      status,
      statusChips,
      tagId
    ]
  )
  return (
    <Page>
      <PageHeader
        title="Бібліотеки"
        subtitle="Що використовую, що хочу спробувати й як це встановити."
        actions={actions}
      >
        {toolbar}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualGrid
              className="-ml-1 -mr-3 px-1"
              items={list.items}
              loading={list.isLoading}
              getKey={(l) => l.id}
              minColumnWidth={TILES.minColumnWidth}
              stackBesideDetail
              rowHeight={openId ? 52 : TILES.rowHeight}
              gap={TILES.gap}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              renderItem={renderItem}
              empty={
                // Not over a placeholder page (keepPreviousData): no flash of the empty-base state after a reset.
                !list.isLoading &&
                !list.isPlaceholderData &&
                (filtered ? (
                  <NoResults
                    icon={Package}
                    hint={noResultsHint(q, !!(tagId || status || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="cube"
                    title="Бібліотек поки немає"
                    hint="Напишіть назву пакета в полі вище й натисніть Enter, а команду встановлення й посилання додайте в записі."
                  />
                ))
              }
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : openId && openItem ? (
              <LibraryDetail key={openItem.id} lib={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
