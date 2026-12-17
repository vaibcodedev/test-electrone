import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Component, Plus } from 'lucide-react'
import { useApiMutation, useInfiniteApi } from '@/api/query'
import { api } from '@/api/client'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { TagFilter } from '@/components/common/record/tags'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { Button } from '@/components/ui/button'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { bindMenu } from '@/components/common/record-menu'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { TILES } from '../model/skeleton'
import { componentMenu } from '../model/menu'
import { componentJson } from '../model/component-json'
import { ComponentTile } from '../components/component-tile'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

export function ComponentsPage(): ReactElement {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const q = useDebounced(search.trim())
  // Paged + virtualized: live-preview iframes are heavy, so only visible tiles are mounted.
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const query = { search: q || undefined, tagId, favorite: favorite || undefined }
  const list = useInfiniteApi('components', 'list', query, { pageSize: 60, empty: baseEmpty })
  const create = useApiMutation('components', 'create')

  // By the debounced query the list was fetched with: right after «Скинути фільтри» the old empty result is
  // still on screen, and the raw input would flash the empty-base state over it.
  const filtered = !!(q || tagId || favorite)
  const resetFilters = (): void => {
    setSearch('')
    setTagId(undefined)
    setFavorite(false)
  }

  const createNew = async (): Promise<void> => {
    // Enter or a double click while the request is running must not create a second component.
    if (create.isPending) return
    try {
      // No starter code: an untouched component stays a draft and is discarded on leaving (component-page);
      // «Вставити приклад» in the editor fills it on request.
      const c = await create.mutateAsync({ title: 'Новий компонент', code: '', language: 'tsx' })
      void navigate(`/components/${c.id}`)
    } catch {
      // useApiMutation has already shown the error toast; there is nothing to open.
    }
  }

  return (
    <Page>
      <PageHeader
        title="Компоненти"
        subtitle="Код, живе прев’ю й скриншот — щоб готові шматки інтерфейсу завжди були під рукою."
        actions={
          <>
            <CopyJsonButton
              what="Компоненти"
              disabled={!list.items.length}
              // The whole filtered list, fetched on click — not just the pages loaded so far.
              getData={async () => (await api.components.list(query)).map(componentJson)}
            />
            <ImportButton
              kind="component"
              onImported={(id) => id && void navigate(`/components/${id}`)}
            />
            <Button variant="lime" onClick={() => void createNew()} disabled={create.isPending}>
              <Plus /> Компонент
            </Button>
          </>
        }
      >
        <FilterBar
          emptyBase={!search && !filtered && list.showEmpty && !list.items.length}
          trailing={
            <>
              <FavoriteFilter type="component" value={favorite} onChange={setFavorite} />
              <TagFilter entityType="component" value={tagId} onChange={setTagId} tone="accent" />
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Пошук за назвою й кодом"
              />
            </>
          }
        />
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <VirtualGrid
          items={list.items}
          loading={list.isLoading}
          getKey={(c) => c.id}
          minColumnWidth={TILES.minColumnWidth}
          rowHeight={TILES.rowHeight}
          gap={TILES.gap}
          hasMore={list.hasMore}
          loadingMore={list.loadingMore}
          onLoadMore={list.loadMore}
          renderItem={(c) => (
            <ComponentTile
              item={c}
              onOpen={() => navigate(`/components/${c.id}`)}
              menu={bindMenu(componentMenu, c, { onOpen: () => navigate(`/components/${c.id}`) })}
            />
          )}
          empty={
            !list.isLoading &&
            !list.isPlaceholderData &&
            (filtered ? (
              <NoResults
                icon={Component}
                hint={noResultsHint(q, !!(tagId || favorite))}
                onReset={resetFilters}
              />
            ) : (
              <EmptyState
                illustration="puzzle"
                title="Компонентів поки немає"
                hint="Збережіть кнопку, картку чи цілий блок — прев’ю збереться просто в застосунку."
                cta={{ label: 'Створити компонент', icon: Plus, onClick: () => void createNew() }}
              />
            ))
          }
        />
      </PageBody>
    </Page>
  )
}
