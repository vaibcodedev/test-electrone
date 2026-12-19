import { useCallback, useMemo, useState, type ReactElement } from 'react'
import { Bug } from 'lucide-react'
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
import { QuickCreate } from '@/components/common/record/quick-create'
import { problemMenu } from '../model/menu'
import { problemJson } from '../model/problem-json'
import {
  RESOLVED_FILTER_LABEL,
  RESOLVED_FILTERS,
  VIEW_KEY,
  type ResolvedFilter
} from '../model/constants'
import { ROW_HEIGHT } from '../model/skeleton'
import { ProblemDetail } from '../components/problem-detail'
import { ProblemRow } from '../components/problem-row'
import { ProblemTile } from '../components/problem-tile'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function ProblemsPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [resolved, setResolved] = useState<ResolvedFilter | undefined>()
  const [openId, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Chip counters come from the server under the same search and tag; the rendered list is paged + virtualized.
  const { data: stateCounts } = useApi('problems', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = useMemo(
    () => ({ ...base, resolved: resolved ? resolved === 'resolved' : undefined }),
    [base, resolved]
  )
  const list = useInfiniteApi('problems', 'list', query, { empty: baseEmpty })
  const openRecord = useInPlaceApi('problems', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  // A problem is created from a typed title only (saveModel 'auto': no empty «Нова проблема» in the list); it opens
  // beside the list, already editable.
  const { mutateAsync: create, isPending: creating } = useApiMutation('problems', 'create', {
    openInEdit: false
  })
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (f: ItemOf<'problems', 'list'>, active: boolean): ReactElement => (
      <ProblemTile
        problem={f}
        active={active}
        onOpen={() => setOpen(f.id)}
        menu={bindMenu(problemMenu, f, { onOpen: () => setOpen(f.id) })}
      />
    ),
    [setOpen]
  )
  const renderRow = useCallback(
    (f: ItemOf<'problems', 'list'>, active: boolean): ReactElement => (
      <ProblemRow
        problem={f}
        active={active}
        onOpen={() => setOpen(f.id)}
        menu={bindMenu(problemMenu, f, { onOpen: () => setOpen(f.id) })}
      />
    ),
    [setOpen]
  )

  const stateChips = useMemo(
    () =>
      presentChips(
        RESOLVED_FILTERS,
        { open: stateCounts?.open ?? 0, resolved: stateCounts?.resolved ?? 0 },
        (v) => RESOLVED_FILTER_LABEL[v],
        resolved
      ),
    [stateCounts, resolved]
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

  const hasItems = list.items.length > 0
  // The header keeps its elements between renders: opening another record (?open=) draws it no more.
  const actions = useMemo(
    () => (
      <>
        {!emptyBase && <ViewToggle value={view} onChange={setView} />}
        <CopyJsonButton
          what="Проблеми"
          disabled={!hasItems}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.problems.list(query)).map(problemJson)}
        />
        <ImportButton kind="problem" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [emptyBase, view, setView, hasItems, query, setOpen]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Нова проблема"
            placeholder="Нова проблема: назва й Enter"
            pending={creating}
            create={(title) => create({ title, resolved: false })}
            onCreated={setOpen}
          />
        }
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
            <FavoriteFilter type="problem" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="problem" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Проблема або рішення" />
          </>
        }
      />
    ),
    [creating, create, setOpen, emptyBase, stateChips, resolved, favorite, tagId, search]
  )

  return (
    <Page>
      <PageHeader
        title="Проблеми"
        subtitle="Що не виходило і як це вирішили — щоб удруге не шукати."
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
                    icon={Bug}
                    hint={noResultsHint(q, !!(tagId || resolved || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="tool"
                    title="Проблем поки немає"
                    hint="Напишіть назву проблеми в полі вище й натисніть Enter. Запишіть і рішення, і за півроку пошук знайде його, а не доведеться шукати знову."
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
            ) : openId && openItem ? (
              <ProblemDetail key={openItem.id} problem={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
