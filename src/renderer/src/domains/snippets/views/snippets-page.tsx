import { useState, type ReactElement } from 'react'
import { CodeXml, Plus } from 'lucide-react'
import { SNIPPET_LANGUAGES, type SnippetLanguage } from '@shared/domain/snippets'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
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
import { Button } from '@/components/ui/button'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { ImportButton } from '@/components/common/data/import-dialog'
import { bindMenu } from '@/components/common/record-menu'
import { TILES } from '../model/skeleton'
import { snippetMenu } from '../model/menu'
import { SnippetCard } from '../components/snippet-card'
import { SnippetDetail } from '../components/snippet-detail'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function SnippetsPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState<SnippetLanguage | undefined>()
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [openId, setOpen] = useOpenParam()
  const q = useDebounced(search.trim())
  const base = { search: q || undefined, tagId, favorite: favorite || undefined }
  // Chip counters come from the server under the same search and tag; the rendered grid is paged + virtualized.
  const { data: counts = {} } = useApi('snippets', 'counts', base)
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi('snippets', 'list', { ...base, language }, { empty: baseEmpty })
  const openRecord = useInPlaceApi('snippets', 'get', openId ?? '', { enabled: !!openId })
  const openItem = openRecord.data
  const create = useApiMutation('snippets', 'create')
  const markCopied = useApiMutation('snippets', 'markCopied', { silent: true })

  const languageChips = presentChips(SNIPPET_LANGUAGES, counts, (l) => LANGUAGE_LABEL[l], language)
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

  const createNew = async (): Promise<void> => {
    if (create.isPending) return
    try {
      const created = await create.mutateAsync({
        title: 'Новий сніпет',
        language: language ?? 'typescript'
      })
      setOpen(created.id)
    } catch {
      // useApiMutation has already shown the error toast; there is nothing to open.
    }
  }

  return (
    <Page>
      <PageHeader
        title="Сніпети"
        subtitle="GraphQL-запити Hydrogen, хуки, конфіги — знайти й скопіювати за пару секунд."
        actions={
          <>
            {exportCount > 0 && (
              <CopyJsonButton
                what="Сніпети"
                // The whole filtered list, fetched on click — not just the loaded pages of the grid.
                getData={async () =>
                  (await api.snippets.list({ ...base, language })).map((s) => ({
                    title: s.title,
                    language: s.language,
                    description: s.description,
                    code: s.code
                  }))
                }
              />
            )}
            <ImportButton kind="snippet" onImported={(id) => id && setOpen(id)} />
            <Button variant="lime" onClick={() => void createNew()} disabled={create.isPending}>
              <Plus /> Сніпет
            </Button>
          </>
        }
      >
        <FilterBar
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
              renderItem={(s) => (
                <SnippetCard
                  item={s}
                  active={s.id === openId}
                  compact={!!openId}
                  onOpen={() => setOpen(s.id)}
                  onCopied={() => markCopied.mutate(s.id)}
                  menu={bindMenu(snippetMenu, s, { onOpen: () => setOpen(s.id) })}
                />
              )}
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
                    hint="Збережіть шматок коду, який пишете вже не вперше."
                    cta={{ label: 'Створити сніпет', icon: Plus, onClick: () => void createNew() }}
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
