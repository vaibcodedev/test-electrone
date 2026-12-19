import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { Bookmark as BookmarkIcon } from 'lucide-react'
import {
  BOOKMARK_STATUSES,
  type BookmarkKind,
  type BookmarkSort,
  type BookmarkStatus
} from '@shared/domain/bookmarks'
import { api } from '@/api/client'
import { useApi, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { useCollectionView } from '@/hooks/ui/use-collection-view'
import { Page, PageHeader } from '@/components/layouts/page'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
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
import { bookmarkJson } from '../model/bookmark-json'
import { VIEW_KEY, type ReadingFilter } from '../model/view'
import { ROW_HEIGHT, TILES } from '../model/skeleton'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function BookmarksPage(): ReactElement | null {
  const [reading, setReading] = useState<ReadingFilter | undefined>()
  const [kind, setKind] = useState<BookmarkKind | undefined>()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [sort, setSort] = useState<BookmarkSort>('new')
  const [view, setView] = useCollectionView(VIEW_KEY)
  const [openId, setOpen] = useOpenParam()
  const openSite = useOpenSite()
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  const status: BookmarkStatus | undefined = reading === 'reading' ? undefined : reading
  // The chip counters are counted by the server: statuses among reading ones within the kind, kinds over all.
  const { data: counts } = useApi('bookmarks', 'counts', { ...base, kind })
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = useMemo(
    () => ({ ...base, kind, reading: reading ? true : undefined, status, sort }),
    [base, kind, reading, status, sort]
  )
  const list = useInfiniteApi('bookmarks', 'list', query, { empty: baseEmpty })
  const openRecord = useInPlaceApi('bookmarks', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (b: ItemOf<'bookmarks', 'list'>, active: boolean): ReactElement => (
      <BookmarkTile
        bookmark={b}
        active={active}
        onOpen={() => setOpen(b.id)}
        onOpenSite={() => openSite(b)}
        menu={bindMenu(bookmarkMenu, b, { onOpen: () => setOpen(b.id) })}
      />
    ),
    [setOpen, openSite]
  )
  const renderRow = useCallback(
    (b: ItemOf<'bookmarks', 'list'>, active: boolean): ReactElement => (
      <BookmarkRow
        bookmark={b}
        active={active}
        onOpen={() => setOpen(b.id)}
        onOpenSite={() => openSite(b)}
        menu={bindMenu(bookmarkMenu, b, { onOpen: () => setOpen(b.id) })}
      />
    ),
    [setOpen, openSite]
  )

  const kindCounts = useMemo(() => counts?.byKind ?? {}, [counts])
  const usedKinds = Object.values(kindCounts).filter(Boolean).length
  // «Усі» · «У читанні N» · its statuses: only when something is being read (a plain link has no status).
  const readingChips = useMemo(
    () => [
      { value: 'reading' as const, label: 'У читанні', count: counts?.reading ?? 0 },
      ...BOOKMARK_STATUSES.map((s) => ({
        value: s,
        label: STATUS_LABEL[s],
        count: counts?.byStatus[s] ?? 0
      }))
    ],
    [counts]
  )

  const filtered = !!(q || tagId || reading || kind || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setReading(undefined)
    setKind(undefined)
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

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {!emptyBase && <ViewControls view={view} onView={setView} sort={sort} onSort={setSort} />}
        <CopyJsonButton
          what="Закладки"
          disabled={!list.items.length}
          // The whole filtered list in its order, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.bookmarks.list(query)).map(bookmarkJson)}
        />
        <ImportButton kind="bookmark" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [emptyBase, list.items.length, query, setOpen, setView, sort, view]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={<NewLinkInput onOpen={setOpen} />}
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
            <TagFilter entityType="bookmark" value={tagId} onChange={setTagId} />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Назва, сайт, опис, нотатки"
            />
          </>
        }
      />
    ),
    [
      emptyBase,
      favorite,
      kind,
      kindCounts,
      reading,
      readingChips,
      search,
      setOpen,
      tagId,
      usedKinds
    ]
  )
  return (
    <Page>
      <PageHeader
        title="Закладки"
        subtitle="Корисні сайти, статті й відео під рукою. Що читаєте — позначайте «У читанні»."
        actions={actions}
      >
        {toolbar}
      </PageHeader>
      <div className="flex min-h-0 flex-1 px-8 pb-6">
        <MasterDetail
          list={
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <EmptyStubsNotice />
              {/* Tiles need the width: beside an open record the bookmarks stand as a list. */}
              <VirtualCollection
                className="-ml-1 -mr-3 px-1"
                view={view}
                source={list}
                getKey={(b) => b.id}
                activeKey={openId}
                empty={list.showEmpty && empty}
                tiles={{
                  minColumnWidth: TILES.minColumnWidth,
                  rowHeight: TILES.rowHeight,
                  render: renderTile
                }}
                rows={{
                  estimateSize: ROW_HEIGHT,
                  gap: 8,
                  render: renderRow
                }}
              />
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
