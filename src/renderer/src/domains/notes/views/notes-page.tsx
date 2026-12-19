/** General notes — everything that is not Claude-specific. Optional folders + global tags. */
import { useCallback, useMemo, useState, type ReactElement } from 'react'
import { NotebookPen } from 'lucide-react'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { ViewToggle } from '@/components/common/data/view-toggle'
import { useCollectionView } from '@/hooks/ui/use-collection-view'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { bindMenu } from '@/components/common/record-menu'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { noteMenu } from '../model/menu'
import { noteJson } from '../model/note-json'
import { NO_FOLDER, VIEW_KEY } from '../model/constants'
import { ROW_HEIGHT } from '../model/skeleton'
import { NoteDetail } from '../components/note-detail'
import { NoteRow } from '../components/note-row'
import { NoteTile } from '../components/note-tile'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Stable empty value of the folder counters (a fresh `[]` per render would change every derived list). */
const NO_COUNTS: { folder: string; count: number }[] = []

export function NotesPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [folder, setFolder] = useState<string | undefined>()
  const [openId, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = useMemo(
    () => ({
      ...base,
      folder: folder === undefined ? undefined : folder === NO_FOLDER ? '' : folder
    }),
    [base, folder]
  )
  const list = useInfiniteApi('notes', 'list', query, { empty: baseEmpty })
  // Folder counters under the same search, tag and «Обране», so the filter never promises notes the result lacks.
  const { data: counts = NO_COUNTS } = useApi('notes', 'folderCounts', base)
  const openRecord = useInPlaceApi('notes', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  // Created from a typed title only (saveModel 'auto'): no empty «Нова нотатка» in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('notes', 'create', {
    openInEdit: false
  })
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (n: ItemOf<'notes', 'list'>, active: boolean): ReactElement => (
      <NoteTile
        note={n}
        active={active}
        onOpen={() => setOpen(n.id)}
        menu={bindMenu(noteMenu, n, { onOpen: () => setOpen(n.id) })}
      />
    ),
    [setOpen]
  )
  const renderRow = useCallback(
    (n: ItemOf<'notes', 'list'>, active: boolean): ReactElement => (
      <NoteRow
        note={n}
        active={active}
        onOpen={() => setOpen(n.id)}
        menu={bindMenu(noteMenu, n, { onOpen: () => setOpen(n.id) })}
      />
    ),
    [setOpen]
  )

  const named = useMemo(() => counts.filter((c) => c.folder !== ''), [counts])
  const unfiled = counts.find((c) => c.folder === '')?.count ?? 0
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || folder || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  // In natural order from main («Тека 2» before «Тека 10»). The selected folder stays even when it has just
  // been emptied, so the active filter is visible.
  const folderOptions = useMemo(
    () => [
      ...named.map((c) => ({ value: c.folder, label: c.folder, count: c.count })),
      ...(folder && folder !== NO_FOLDER && !named.some((c) => c.folder === folder)
        ? [{ value: folder, label: folder, count: 0 }]
        : []),
      ...((named.length && unfiled) || folder === NO_FOLDER
        ? [{ value: NO_FOLDER, label: 'Без теки', count: unfiled }]
        : [])
    ],
    [named, folder, unfiled]
  )

  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setFolder(undefined)
  }

  const hasItems = list.items.length > 0
  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {!emptyBase && <ViewToggle value={view} onChange={setView} />}
        <CopyJsonButton
          what="Нотатки"
          disabled={!hasItems}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.notes.list(query)).map(noteJson)}
        />
        <ImportButton kind="note" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [emptyBase, hasItems, query, setOpen, setView, view]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          // A note goes into the folder being filtered.
          <QuickCreate
            label="Нова нотатка"
            placeholder="Нова нотатка: назва й Enter"
            pending={creating}
            create={(title) =>
              create({
                title,
                folder: folder && folder !== NO_FOLDER ? folder : ''
              })
            }
            onCreated={setOpen}
          />
        }
        emptyBase={emptyBase}
        chips={
          folderOptions.length > 0 && (
            <ValueFilter
              value={folder}
              onChange={setFolder}
              options={folderOptions}
              allLabel="Усі теки"
              searchPlaceholder="Знайти теку…"
              resetLabel="Скинути теку"
            />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="note" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="note" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Шукати в нотатках" />
          </>
        }
      />
    ),
    [create, creating, emptyBase, favorite, folder, folderOptions, search, setOpen, tagId]
  )
  return (
    <Page>
      <PageHeader
        title="Нотатки"
        subtitle="Усе, що не про ШІ: домовленості, процеси, чернетки думок."
        actions={actions}
      >
        {toolbar}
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
                    icon={NotebookPen}
                    hint={noResultsHint(q, !!(tagId || folder || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="notebook"
                    title="Нотаток поки немає"
                    hint="Напишіть назву першої нотатки в полі вище й натисніть Enter. Розкласти по теках можна потім."
                  />
                ))
              }
              tiles={{
                ...TEXT_TILE,
                render: renderTile
              }}
              rows={{
                estimateSize: ROW_HEIGHT,
                render: renderRow
              }}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : openItem ? (
              <NoteDetail key={openItem.id} note={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
