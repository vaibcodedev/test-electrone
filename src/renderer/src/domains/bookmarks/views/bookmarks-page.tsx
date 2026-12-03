import { useState, type ReactElement } from 'react'
import { Bookmark as BookmarkIcon } from 'lucide-react'
import {
  BOOKMARK_STATUSES,
  type BookmarkKind,
  type BookmarkSort,
  type BookmarkStatus
} from '@shared/domain/bookmarks'
import { useApi, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { useUi } from '@/stores/ui-store'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid, VirtualList } from '@/components/common/data/virtual-list'
import { Page, PageHeader } from '@/components/layouts/page'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { ImportButton } from '@/components/common/data/import-dialog'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { bindMenu } from '@/components/common/record-menu'
import { BookmarkDetail } from '../components/bookmark-detail'
import { BookmarkRow } from '../components/bookmark-row'
import { BookmarkTile } from '../components/bookmark-tile'
import { BookmarksEmpty } from '../components/bookmarks-empty'
import { EmptyStubsNotice } from '../components/empty-stubs-notice'
import { KindFilter } from '../components/kind-filter'
import { NewLinkInput } from '../components/new-link-input'
import { ViewControls } from '../components/view-controls'
import { useOpenSite } from '../hooks/use-open-site'
import { STATUS_LABEL } from '../model/labels'
import { bookmarkMenu } from '../model/menu'
import { isBookmarkView, VIEW_KEY, type ReadingFilter } from '../model/view'

export function BookmarksPage(): ReactElement | null {
  const [reading, setReading] = useState<ReadingFilter | undefined>()
  const [kind, setKind] = useState<BookmarkKind | undefined>()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [sort, setSort] = useState<BookmarkSort>('new')
  const stored = useUi((s) => s.views[VIEW_KEY])
  const setView = useUi((s) => s.setView)
  const view = isBookmarkView(stored) ? stored : 'tiles'
  const [openId, setOpen] = useOpenParam()
  const openSite = useOpenSite()
  const q = useDebounced(search.trim())
  const base = { search: q || undefined, tagId, favorite: favorite || undefined }
  const status: BookmarkStatus | undefined = reading === 'reading' ? undefined : reading
  // The chip counters are counted by the server: statuses among reading ones within the kind, kinds over all.
  const { data: counts } = useApi('bookmarks', 'counts', { ...base, kind })
  const list = useInfiniteApi('bookmarks', 'list', {
    ...base,
    kind,
    reading: reading ? true : undefined,
    status,
    sort
  })
  const openRecord = useInPlaceApi('bookmarks', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data

  const kindCounts = counts?.byKind ?? {}
  const usedKinds = Object.values(kindCounts).filter(Boolean).length
  // «Усі» · «У читанні N» · its statuses: only when something is being read (a plain link has no status).
  const readingChips = [
    { value: 'reading' as const, label: 'У читанні', count: counts?.reading ?? 0 },
    ...BOOKMARK_STATUSES.map((s) => ({
      value: s,
      label: STATUS_LABEL[s],
      count: counts?.byStatus[s] ?? 0
    }))
  ]

  const filtered = !!(q || tagId || reading || kind || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  // Tiles need the width: beside an open record the bookmarks stand as a list.
  const tiles = view === 'tiles' && !openId
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setReading(undefined)
    setKind(undefined)
  }
  const item = {
    open: (id: string) => () => setOpen(id),
    menu: (b: (typeof list.items)[number]) =>
      bindMenu(bookmarkMenu, b, { onOpen: () => setOpen(b.id) })
  }
  const empty =
    !list.isPlaceholderData &&
    (filtered ? (
      <NoResults
        icon={BookmarkIcon}
        hint={noResultsHint(q, !!(tagId || reading || kind || favorite))}
        onReset={resetFilters}
      />
    ) : (
      <BookmarksEmpty />
    ))

  return (
    <Page>
      <PageHeader
        title="Закладки"
        subtitle="Корисні сайти, статті й відео під рукою. Що читаєте — позначайте «У читанні»."
        actions={
          <>
            {!emptyBase && (
              <ViewControls
                view={view}
                onView={(v) => setView(VIEW_KEY, v)}
                sort={sort}
                onSort={setSort}
              />
            )}
            <ImportButton kind="bookmark" onImported={(id) => id && setOpen(id)} />
          </>
        }
      >
        <FilterBar
          emptyBase={emptyBase}
          chips={
            <FilterChips
              label="Читання"
              allLabel="Усі"
              value={reading}
              onChange={setReading}
              options={readingChips}
            />
          }
          trailing={
            <>
              {(usedKinds > 1 || kind) && (
                <KindFilter value={kind} counts={kindCounts} onChange={setKind} />
              )}
              <FavoriteFilter type="bookmark" value={favorite} onChange={setFavorite} />
              <TagFilter value={tagId} onChange={setTagId} />
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Назва, сайт, опис, нотатки"
              />
            </>
          }
        />
      </PageHeader>
      <div className="flex min-h-0 flex-1 px-8 pb-6">
        <MasterDetail
          list={
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <NewLinkInput onOpen={setOpen} />
              <EmptyStubsNotice />
              {tiles ? (
                <VirtualGrid
                  className="-mx-1 px-1"
                  items={list.items}
                  loading={list.isLoading}
                  getKey={(b) => b.id}
                  minColumnWidth={232}
                  rowHeight={268}
                  gap={12}
                  hasMore={list.hasMore}
                  loadingMore={list.loadingMore}
                  onLoadMore={list.loadMore}
                  error={list.isError}
                  onRetry={() => void list.refetch()}
                  empty={list.showEmpty && empty}
                  renderItem={(b) => (
                    <BookmarkTile
                      bookmark={b}
                      active={b.id === openId}
                      onOpen={item.open(b.id)}
                      onOpenSite={() => openSite(b)}
                      menu={item.menu(b)}
                    />
                  )}
                />
              ) : (
                <VirtualList
                  className="-mx-1 px-1"
                  items={list.items}
                  loading={list.isLoading}
                  getKey={(b) => b.id}
                  estimateSize={84}
                  gap={8}
                  hasMore={list.hasMore}
                  loadingMore={list.loadingMore}
                  onLoadMore={list.loadMore}
                  error={list.isError}
                  onRetry={() => void list.refetch()}
                  activeKey={openId ?? undefined}
                  empty={list.showEmpty && empty}
                  renderItem={(b) => (
                    <BookmarkRow
                      bookmark={b}
                      active={b.id === openId}
                      onOpen={item.open(b.id)}
                      onOpenSite={() => openSite(b)}
                      menu={item.menu(b)}
                    />
                  )}
                />
              )}
            </div>
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : openId && openItem ? (
              <BookmarkDetail key={openItem.id} item={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </div>
    </Page>
  )
}
