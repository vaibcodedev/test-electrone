import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { IDEA_STATUSES, type IdeaStatus } from '@shared/domain/ideas'
import { api } from '@/api/client'
import { useApi, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { accelToKeys, DEFAULT_QUICK_ADD } from '@/app/shortcuts'
import { VirtualCollection } from '@/components/common/data/virtual-list'
import { ViewToggle } from '@/components/common/data/view-toggle'
import { useCollectionView } from '@/hooks/ui/use-collection-view'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Page, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { bindMenu } from '@/components/common/record-menu'
import { IDEA_STATUS_LABEL } from '../model/labels'
import { ideaMenu } from '../model/menu'
import { ideaJson } from '../model/idea-json'
import { VIEW_KEY } from '../model/constants'
import { ROW_HEIGHT } from '../model/skeleton'
import { IdeaDetail } from '../components/idea-detail'
import { IdeaRow } from '../components/idea-row'
import { IdeaTile } from '../components/idea-tile'
import { NewIdeaInput } from '../components/new-idea-input'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function IdeasPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [status, setStatus] = useState<IdeaStatus | undefined>()
  const [favorite, setFavorite] = useState(false)
  const { data: settings } = useApi('settings', 'get')
  // Loaded here, not inside the pane: MasterDetail keeps the previous record until this one arrives.
  const openRecord = useInPlaceApi('ideas', 'get', open ?? '', { enabled: !!open })
  const openIdea = openRecord.data
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Chip counters come from the server under the same search and tag; the list itself is paged + virtualized.
  const { data: counts } = useApi('ideas', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi('ideas', 'list', { ...base, status }, { empty: baseEmpty })
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (idea: ItemOf<'ideas', 'list'>, active: boolean): ReactElement => (
      <IdeaTile
        idea={idea}
        active={active}
        onOpen={() => setOpen(idea.id)}
        menu={bindMenu(ideaMenu, idea, { onOpen: () => setOpen(idea.id) })}
      />
    ),
    [setOpen]
  )
  const renderRow = useCallback(
    (idea: ItemOf<'ideas', 'list'>, active: boolean): ReactElement => (
      <IdeaRow
        idea={idea}
        active={active}
        onClick={() => setOpen(idea.id)}
        menu={bindMenu(ideaMenu, idea, { onOpen: () => setOpen(idea.id) })}
      />
    ),
    [setOpen]
  )

  const statusChips = useMemo(
    () => presentChips(IDEA_STATUSES, counts ?? {}, (s) => IDEA_STATUS_LABEL[s], status),
    [counts, status]
  )
  // The debounced query, not the raw text: otherwise «Нічого не знайдено» flashed before the server answered.
  const filtered = !!(q || status || tagId || favorite)
  // No ideas at all: nothing to search or filter, so the filter row keeps its place unseen above the empty state.
  // Shown while the counts load, so an ordinary page doesn't jump; known at once from the menu's counts.
  const none = !filtered && (baseEmpty || (!!counts && Object.values(counts).every((n) => !n)))
  const resetFilters = (): void => {
    setSearch('')
    setStatus(undefined)
    setTagId(undefined)
    setFavorite(false)
  }

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {!none && <ViewToggle value={view} onChange={setView} />}
        <CopyJsonButton
          what="Ідеї"
          disabled={!list.items.length}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.ideas.list({ ...base, status })).map(ideaJson)}
        />
        <ImportButton kind="idea" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [base, list.items.length, none, setOpen, setView, status, view]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={<NewIdeaInput onCreated={setOpen} />}
        emptyBase={none}
        chips={
          statusChips.length > 0 && (
            <FilterChips allLabel="Усі" value={status} onChange={setStatus} options={statusChips} />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="idea" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="idea" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Пошук ідей" />
          </>
        }
      />
    ),
    [favorite, none, search, setOpen, status, statusChips, tagId]
  )
  return (
    <Page>
      <PageHeader
        title="Ідеї"
        subtitle="Записуйте все, що спадає на думку. Дозрілу ідею — однією кнопкою в дошку."
        actions={actions}
      >
        {toolbar}
      </PageHeader>
      <div className="flex min-h-0 flex-1 px-8 pb-6">
        <MasterDetail
          list={
            <VirtualCollection
              view={view}
              source={list}
              getKey={(idea) => idea.id}
              activeKey={open}
              tiles={{
                ...TEXT_TILE,
                render: renderTile
              }}
              rows={{
                estimateSize: ROW_HEIGHT,
                render: renderRow
              }}
              empty={
                !list.isLoading &&
                (filtered ? (
                  <NoResults
                    hint={noResultsHint(q, !!(status || tagId || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="bulb"
                    title="Ідей поки немає"
                    hint={
                      <>
                        Напишіть першу ідею в полі вище або натисніть{' '}
                        <KbdGroup>
                          {accelToKeys(settings?.quickAddShortcut || DEFAULT_QUICK_ADD).map((k) => (
                            <Kbd key={k}>{k}</Kbd>
                          ))}
                        </KbdGroup>{' '}
                        у будь-якому вікні.
                      </>
                    }
                  />
                ))
              }
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : open && openIdea?.id === open ? (
              <IdeaDetail key={openIdea.id} idea={openIdea} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </div>
    </Page>
  )
}
