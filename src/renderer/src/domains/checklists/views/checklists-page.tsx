import { useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useApi, useApiMutation, useInfiniteApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { TagFilter } from '@/components/common/record/tags'
import { Page, PageHeader } from '@/components/layouts/page'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { TILES } from '../model/skeleton'
import { LaunchDialog } from '../components/launch-dialog'
import type { ChecklistTab } from '../model/types'
import { TabLabel } from '../components/list/tab-label'
import { TemplateCard } from '../components/list/template-card'
import { RunCard } from '../components/list/run-card'

export function ChecklistsPage(): ReactElement {
  const [params, setParams] = useSearchParams()
  const tab: ChecklistTab = params.get('tab') === 'runs' ? 'run' : 'template'
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [launch, setLaunch] = useState<{ id: string; title: string } | null>(null)
  const navigate = useNavigate()
  const q = useDebounced(search.trim())
  const filtered = !!(q || tagId || favorite)
  const page = useInfiniteApi('checklists', 'list', {
    kind: tab,
    search: q || undefined,
    tagId,
    favorite: favorite || undefined
  })
  const { data: counts } = useApi('checklists', 'counts')
  // A template is created from a typed title only (saveModel 'auto': no empty «Новий чек-лист» in the list); it opens
  // with the caret in «Додати пункт» (?add=1). Runs come from «Запустити».
  const create = useApiMutation('checklists', 'create', { openInEdit: false })

  return (
    <Page>
      <PageHeader
        title="Чек-листи"
        subtitle="Шаблони для повторюваних процесів: запуск магазину, деплой, SEO. Кожен запуск — окремий запис з галочками."
        actions={
          <>
            <ImportButton
              kind="checklist"
              onImported={(id) => id && navigate(`/checklists/${id}`)}
            />
          </>
        }
      >
        <FilterBar
          chips={
            <Segmented<ChecklistTab>
              options={[
                { value: 'template', label: <TabLabel label="Шаблони" count={counts?.template} /> },
                { value: 'run', label: <TabLabel label="Запуски" count={counts?.run} /> }
              ]}
              value={tab}
              onChange={(v) => setParams(v === 'run' ? { tab: 'runs' } : {}, { replace: true })}
            />
          }
          // Nothing to search in a tab without records; the tabs themselves stay.
          trailing={
            (search || filtered || counts?.[tab] !== 0) && (
              <>
                <FavoriteFilter type="checklist" value={favorite} onChange={setFavorite} />
                <TagFilter entityType="checklist" value={tagId} onChange={setTagId} />
                <SearchInput value={search} onChange={setSearch} placeholder="Пошук чек-листів" />
              </>
            )
          }
        />
      </PageHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-8 pb-6">
        {tab === 'template' && (
          // -mx-1: the field's own room for the focus ring, so its edge lines up with the tiles.
          <div className="-mx-1 max-w-xl">
            <QuickCreate
              label="Новий шаблон"
              placeholder="Новий шаблон: назва й Enter"
              pending={create.isPending}
              create={(title) => create.mutateAsync({ title, kind: 'template' })}
              onCreated={(id) => void navigate(`/checklists/${id}?add=1`)}
            />
          </div>
        )}
        <VirtualGrid
          items={page.items}
          loading={page.isLoading}
          getKey={(c) => c.id}
          minColumnWidth={TILES.minColumnWidth}
          rowHeight={tab === 'template' ? 200 : TILES.rowHeight}
          hasMore={page.hasMore}
          loadingMore={page.loadingMore}
          onLoadMore={page.loadMore}
          renderItem={(c) =>
            tab === 'template' ? (
              <TemplateCard item={c} onLaunch={() => setLaunch({ id: c.id, title: c.title })} />
            ) : (
              <RunCard item={c} />
            )
          }
          empty={
            !page.isLoading &&
            (filtered ? (
              <NoResults
                hint={noResultsHint(q, !!(tagId || favorite))}
                onReset={() => {
                  setSearch('')
                  setTagId(undefined)
                  setFavorite(false)
                }}
              />
            ) : tab === 'template' ? (
              <EmptyState
                illustration="tick"
                title="Шаблонів поки немає"
                hint="Напишіть назву шаблону в полі вище й натисніть Enter — це список кроків, який ви повторюєте від проєкту до проєкту."
              />
            ) : (
              <EmptyState
                illustration="tick"
                title="Запусків поки немає"
                hint="Відкрийте шаблон і натисніть «Запустити» — з’явиться запуск, у якому можна ставити галочки."
                cta={{ label: 'До шаблонів', onClick: () => setParams({}, { replace: true }) }}
              />
            ))
          }
        />
      </div>
      <LaunchDialog template={launch} open={!!launch} onOpenChange={(o) => !o && setLaunch(null)} />
    </Page>
  )
}
