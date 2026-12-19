import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { Sparkles } from 'lucide-react'
import { CLAUDE_KINDS, type ClaudeKind } from '@shared/domain/claude'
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
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { bindMenu } from '@/components/common/record-menu'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { claudeMenu } from '../model/menu'
import { claudeJson } from '../model/claude-json'
import { KIND_LABEL, VIEW_KEY } from '../model/constants'
import { ROW_HEIGHT } from '../model/skeleton'
import { ClaudeDetail } from '../components/claude-detail'
import { ClaudeRow } from '../components/claude-row'
import { ClaudeTile } from '../components/claude-tile'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Stable empty counters while they load (a fresh `{}` per render would change the chips every time). */
const NO_COUNTS: Partial<Record<ClaudeKind, number>> = {}

export function ClaudePage(): ReactElement {
  const [kind, setKind] = useState<ClaudeKind | undefined>()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [openId, setOpen] = useOpenParam()
  const [view, setView] = useCollectionView(VIEW_KEY)
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Chip counters come from the server under the same search and tag; the rendered list is paged + virtualized.
  const { data: counts = NO_COUNTS } = useApi('claude', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi('claude', 'list', { ...base, kind }, { empty: baseEmpty })
  // Created from a typed title only (saveModel 'auto'): no empty «Нова нотатка» in the list. The kind is the
  // filtered one (else a note) and changes in the record.
  const { mutateAsync: create, isPending: creating } = useApiMutation('claude', 'create', {
    openInEdit: false
  })
  // `mutate` itself: the mutation's result object is new on every render.
  const { mutate: markCopied } = useApiMutation('claude', 'markCopied', { silent: true })
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderTile = useCallback(
    (i: ItemOf<'claude', 'list'>, active: boolean): ReactElement => (
      <ClaudeTile
        item={i}
        active={active}
        showKind={!kind}
        onOpen={() => setOpen(i.id)}
        onCopied={() => markCopied(i.id)}
        menu={bindMenu(claudeMenu, i, { onOpen: () => setOpen(i.id) })}
      />
    ),
    [setOpen, kind, markCopied]
  )
  const renderRow = useCallback(
    (i: ItemOf<'claude', 'list'>, active: boolean): ReactElement => (
      <ClaudeRow
        item={i}
        active={active}
        showKind={!kind}
        onOpen={() => setOpen(i.id)}
        onCopied={() => markCopied(i.id)}
        menu={bindMenu(claudeMenu, i, { onOpen: () => setOpen(i.id) })}
      />
    ),
    [setOpen, kind, markCopied]
  )

  const openRecord = useInPlaceApi('claude', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  const kindChips = useMemo(
    () => presentChips(CLAUDE_KINDS, counts, (k) => KIND_LABEL[k], kind),
    [counts, kind]
  )
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || kind || favorite)
  const emptyBase = !search && !filtered && list.showEmpty && !list.items.length
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setKind(undefined)
  }

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {!emptyBase && <ViewToggle value={view} onChange={setView} />}
        <CopyJsonButton
          what="Записи ШІ-бази"
          disabled={!list.items.length}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.claude.list({ ...base, kind })).map(claudeJson)}
        />
        <ImportButton kind="claude" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [base, emptyBase, kind, list.items.length, setOpen, setView, view]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Новий запис"
            placeholder={
              kind
                ? `Новий запис («${KIND_LABEL[kind]}»): назва й Enter`
                : 'Новий запис: назва й Enter'
            }
            pending={creating}
            create={(title) => create({ kind: kind ?? 'note', title })}
            onCreated={setOpen}
          />
        }
        emptyBase={emptyBase}
        chips={
          kindChips.length > 0 && (
            <FilterChips allLabel="Усе" value={kind} onChange={setKind} options={kindChips} />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="claude" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="claude" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Шукати в ШІ-базі" />
          </>
        }
      />
    ),
    [create, creating, emptyBase, favorite, kind, kindChips, search, setOpen, tagId]
  )
  return (
    <Page>
      <PageHeader
        title="ШІ-база"
        subtitle="Нотатки, гілки, скіли, плагіни, гайди та промти, що спрацювали."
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
              getKey={(i) => i.id}
              activeKey={openId}
              empty={
                // keepPreviousData: right after «Скинути фільтри» the old empty page is still a placeholder —
                // waiting for the real one keeps the empty-base state from flashing.
                !list.isLoading &&
                !list.isPlaceholderData &&
                (filtered ? (
                  <NoResults
                    icon={Sparkles}
                    hint={noResultsHint(q, !!(tagId || kind || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="star"
                    title="У ШІ-базі поки порожньо"
                    hint="Зберігайте промти, що спрацювали, і нотатки про роботу з ШІ: назва в полі вище й Enter, а вид запису змінюється в ньому."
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
              <ClaudeDetail key={openItem.id} item={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
