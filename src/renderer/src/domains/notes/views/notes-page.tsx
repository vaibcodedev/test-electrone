/** General notes — everything that is not Claude-specific. Optional folders + global tags. */
import { useState, type ReactElement } from 'react'
import { NotebookPen, Plus } from 'lucide-react'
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
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { bindMenu } from '@/components/common/record-menu'
import { noteMenu } from '../model/menu'
import { NEW_TITLE, NO_FOLDER, VIEW_KEY } from '../model/constants'
import { NoteDetail } from '../components/note-detail'
import { NoteRow } from '../components/note-row'
import { NoteTile } from '../components/note-tile'

export function NotesPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [folder, setFolder] = useState<string | undefined>()
  const [openId, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const { data: folders = [] } = useApi('notes', 'folders')
  const q = useDebounced(search.trim())
  const base = { search: q || undefined, tagId, favorite: favorite || undefined }
  const list = useInfiniteApi('notes', 'list', {
    ...base,
    folder: folder === undefined ? undefined : folder === NO_FOLDER ? '' : folder
  })
  // Folder counters under the same search and tag, so the chips never promise notes the result lacks
  // (notes.folderCounts takes no filters yet).
  const { data: all = [] } = useApi('notes', 'list', base)
  const openRecord = useInPlaceApi('notes', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  const create = useApiMutation('notes', 'create')

  const countIn = (f: string): number => all.filter((n) => n.folder === f).length
  const unfiled = countIn('')
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || folder || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  // The selected folder stays a chip even when it has just been emptied, so the active filter is visible.
  const folderChips = [
    ...folders.map((f) => ({ value: f, label: f, count: countIn(f) })),
    ...(folder && folder !== NO_FOLDER && !folders.includes(folder)
      ? [{ value: folder, label: folder, count: 0 }]
      : []),
    ...((folders.length && unfiled) || folder === NO_FOLDER
      ? [{ value: NO_FOLDER, label: 'Без теки', count: unfiled }]
      : [])
  ]

  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setFolder(undefined)
  }

  // The server reuses an untouched empty draft (SoftRepository.insert), so this never piles up blank notes.
  const createNew = async (): Promise<void> => {
    if (create.isPending) return
    try {
      const created = await create.mutateAsync({
        title: NEW_TITLE,
        folder: folder && folder !== NO_FOLDER ? folder : ''
      })
      setOpen(created.id)
    } catch {
      // useApiMutation has already shown the error toast; there is nothing to open.
    }
  }

  return (
    <Page>
      <PageHeader
        title="Нотатки"
        subtitle="Усе, що не про ШІ: домовленості, процеси, чернетки думок."
        actions={
          <>
            {!emptyBase && <ViewToggle value={view} onChange={setView} />}
            <Button variant="lime" onClick={() => void createNew()} disabled={create.isPending}>
              <Plus /> Нотатка
            </Button>
          </>
        }
      >
        <FilterBar
          emptyBase={emptyBase}
          chips={
            folderChips.length > 0 && (
              <FilterChips
                allLabel="Усі"
                value={folder}
                onChange={setFolder}
                options={folderChips}
              />
            )
          }
          trailing={
            <>
              <FavoriteFilter type="note" value={favorite} onChange={setFavorite} />
              <TagFilter value={tagId} onChange={setTagId} />
              <SearchInput value={search} onChange={setSearch} placeholder="Шукати в нотатках" />
            </>
          }
        />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualCollection
              className="-mx-1 px-1"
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
                    hint="Створіть першу нотатку — розкласти по теках можна потім."
                    cta={{ label: 'Створити нотатку', icon: Plus, onClick: () => void createNew() }}
                  />
                ))
              }
              tiles={{
                ...TEXT_TILE,
                render: (n) => (
                  <NoteTile
                    note={n}
                    active={n.id === openId}
                    onOpen={() => setOpen(n.id)}
                    menu={bindMenu(noteMenu, n, { onOpen: () => setOpen(n.id) })}
                  />
                )
              }}
              rows={{
                estimateSize: 84,
                render: (n) => (
                  <NoteRow
                    note={n}
                    active={n.id === openId}
                    onOpen={() => setOpen(n.id)}
                    menu={bindMenu(noteMenu, n, { onOpen: () => setOpen(n.id) })}
                  />
                )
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
