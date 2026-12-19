import { useMemo, useCallback, useState, type ReactElement } from 'react'
import { CodeXml } from 'lucide-react'
import { SNIPPET_LANGUAGES, type SnippetLanguage } from '@shared/domain/snippets'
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
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { LANGUAGE_LABEL } from '@/lib/format/code-language'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { bindMenu } from '@/components/common/record-menu'
import { TILES } from '../model/skeleton'
import { snippetMenu } from '../model/menu'
import { snippetJson } from '../model/snippet-json'
import { SnippetCard } from '../components/snippet-card'
import { SnippetDetail } from '../components/snippet-detail'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Stable empty counters while they load (a fresh `{}` per render would change the chips every time). */
const NO_COUNTS: Partial<Record<SnippetLanguage, number>> = {}

export function SnippetsPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState<SnippetLanguage | undefined>()
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [openId, setOpen] = useOpenParam()
  const q = useDebounced(search.trim())
  const base = useMemo(
    () => ({ search: q || undefined, tagId, favorite: favorite || undefined }),
    [q, tagId, favorite]
  )
  // Chip counters come from the server under the same search and tag; the rendered grid is paged + virtualized.
  const { data: counts = NO_COUNTS } = useApi('snippets', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi('snippets', 'list', { ...base, language }, { empty: baseEmpty })
  const openRecord = useInPlaceApi('snippets', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  // Created from a typed title only (saveModel 'auto'): no empty draft in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('snippets', 'create', {
    openInEdit: false
  })
  // `mutate` itself: the mutation's result object is new on every render.
  const { mutate: markCopied } = useApiMutation('snippets', 'markCopied', { silent: true })
  // Beside an open record the cards are compact.
  const compact = !!openId
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (s: ItemOf<'snippets', 'list'>, active: boolean): ReactElement => (
      <SnippetCard
        item={s}
        active={active}
        compact={compact}
        onOpen={() => setOpen(s.id)}
        onCopied={() => markCopied(s.id)}
        menu={bindMenu(snippetMenu, s, { onOpen: () => setOpen(s.id) })}
      />
    ),
    [setOpen, compact, markCopied]
  )

  const languageChips = useMemo(
    () => presentChips(SNIPPET_LANGUAGES, counts, (l) => LANGUAGE_LABEL[l], language),
    [counts, language]
  )
  // By the debounced query the list was fetched with (see the empty state below).
  const filtered = !!(q || tagId || language || favorite)
  // What «Скопіювати як JSON» would copy: a selected empty language has nothing, so no button (not «[]»).
  const exportCount = language
    ? (counts[language] ?? 0)
    : Object.values(counts).reduce<number>((sum, n) => sum + (n ?? 0), 0)
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
    setLanguage(undefined)
  }

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {exportCount > 0 && (
          <CopyJsonButton
            what="Сніпети"
            // The whole filtered list, fetched on click — not just the loaded pages of the grid.
            getData={async () => (await api.snippets.list({ ...base, language })).map(snippetJson)}
          />
        )}
        <ImportButton kind="snippet" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [base, exportCount, language, setOpen]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={
          <QuickCreate
            label="Новий сніпет"
            placeholder="Новий сніпет: назва й Enter"
            pending={creating}
            create={(title) => create({ title, language: language ?? 'typescript' })}
            onCreated={setOpen}
          />
        }
        emptyBase={!search && !filtered && list.showEmpty && !list.items.length}
        chips={
          languageChips.length > 0 && (
            <FilterChips
              allLabel="Усі мови"
              value={language}
              onChange={setLanguage}
              options={languageChips}
            />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="snippet" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="snippet" value={tagId} onChange={setTagId} />
            <SearchInput value={search} onChange={setSearch} placeholder="Назва, опис або код" />
          </>
        }
      />
    ),
    [
      create,
      creating,
      favorite,
      filtered,
      language,
      languageChips,
      list.items.length,
      list.showEmpty,
      search,
      setOpen,
      tagId
    ]
  )
  return (
    <Page>
      <PageHeader
        title="Сніпети"
        subtitle="GraphQL-запити Hydrogen, хуки, конфіги — знайти й скопіювати за пару секунд."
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
              getKey={(s) => s.id}
              minColumnWidth={TILES.minColumnWidth}
              stackBesideDetail
              // Estimates only (rows are measured): compact card with a description line, full card.
              rowHeight={openId ? 112 : TILES.rowHeight}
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
                    icon={CodeXml}
                    hint={noResultsHint(q, !!(tagId || language || favorite))}
                    onReset={resetFilters}
                  />
                ) : (
                  <EmptyState
                    illustration="scissor"
                    title="Сніпетів поки немає"
                    hint="Збережіть шматок коду, який пишете вже не вперше: назва в полі вище й Enter."
                  />
                ))
              }
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : openId && openItem ? (
              <SnippetDetail key={openItem.id} item={openItem} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
