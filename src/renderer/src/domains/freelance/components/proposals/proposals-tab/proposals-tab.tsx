import { useMemo, useState, type ReactElement } from 'react'
import { Award, Kanban, List, Plus } from 'lucide-react'
import { type Platform } from '@shared/domain/freelance'
import { naturalCompare } from '@shared/natural-sort'
import { emptyBaseOptions, useBaseEmpty, useApi, useInfiniteApi } from '@/api/query'
import { BodySkeleton } from '@/components/common/feedback/page-skeleton'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { useUi } from '@/stores/ui-store'
import { capitalize } from '@/lib/format/format'
import { Toggle } from '@/components/ui/toggle'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { ProposalBoard } from '../proposal-board'
import { ProposalList } from '../proposal-list'
import { ProposalEditorSheet } from '../proposal-editor-sheet'
import { StaleBanner } from '../stale-banner'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

type View = 'kanban' | 'list'

/** «Відгуки» tab: kanban/list of proposals with filters, follow-up banner and the editor sheet. */
export function ProposalsTab({
  platform,
  onNew
}: {
  platform: Platform
  onNew: () => void
}): ReactElement {
  const view = (useUi((s) => s.views.proposals) as View | undefined) ?? 'kanban'
  const setView = useUi((s) => s.setView)
  const [search, setSearch] = useState('')
  const [niche, setNiche] = useState<string | undefined>()
  const [starred, setStarred] = useState(false)
  const [openId, setOpenId] = useOpenParam()
  const term = useDebounced(search.trim())
  const base = { platformId: platform.id, search: term || undefined }
  // No proposals on any platform yet (the menu's counts): the empty state at once, no skeleton.
  const none = useBaseEmpty('proposal')
  const blank = emptyBaseOptions(none)
  // Kanban needs every card (and the niche chips count them); the list view pages through the server.
  const { data: allData, isLoading } = useApi('proposals', 'list', base, blank)
  const all = useMemo(() => allData ?? [], [allData])
  // The banner over the board (StaleBanner, the same query): the board waits for it, so the banner arriving later
  // no longer pushes the columns down.
  const stale = useApi('proposals', 'stale', { platformId: platform.id }, blank)
  const settling = useDelayedSkeleton(isLoading || stale.isLoading)
  const paged = useInfiniteApi(
    'proposals',
    'list',
    { ...base, niche, starred: starred || undefined },
    { empty: none }
  )

  const niches = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of all) if (p.niche) counts.set(p.niche, (counts.get(p.niche) ?? 0) + 1)
    return [...counts.entries()]
      .sort((a, b) => naturalCompare(a[0], b[0]))
      .map(([value, count]) => ({ value, label: value, count }))
  }, [all])

  const list = all.filter((p) => (!niche || p.niche === niche) && (!starred || p.starred))
  const emptyBase = !isLoading && all.length === 0 && !term
  const noResults = !isLoading && list.length === 0 && (!!term || !!niche || starred)
  const filterHint = [
    term && `за запитом «${term}»`,
    niche && `з типом «${niche}»`,
    starred && 'серед сильних'
  ]
    .filter(Boolean)
    .join(' ')
  const resetFilters = (): void => {
    setSearch('')
    setNiche(undefined)
    setStarred(false)
  }

  // Kept between renders: switching the open proposal (?open=) does not draw the filters again.
  const toolbar = useMemo(
    () => (
      <FilterBar
        emptyBase={emptyBase && !search}
        chips={
          (starred || all.some((p) => p.starred)) && (
            <Toggle
              variant="chip"
              pressed={starred}
              onPressedChange={setStarred}
              aria-label="Лише сильні"
            >
              <Award /> Сильні
            </Toggle>
          )
        }
        trailing={
          <>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Вакансія, клієнт, текст відгуку"
            />
            <Segmented
              className="w-fit"
              value={view}
              onChange={(v) => setView('proposals', v)}
              options={[
                { value: 'kanban', label: <Kanban />, title: 'Канбан' },
                { value: 'list', label: <List />, title: 'Список' }
              ]}
            />
          </>
        }
        secondary={
          niches.length > 0 && (
            <ValueFilter
              value={niche}
              onChange={setNiche}
              options={niches}
              allLabel="Усі типи завдань"
              searchPlaceholder="Знайти тип завдання…"
              resetLabel="Скинути тип завдання"
            />
          )
        }
      />
    ),
    [all, emptyBase, niche, niches, search, setView, starred, view]
  )

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {toolbar}
      {/* One box for the banner and the board: the skeleton (banner and columns) gives way to both in place, so the
          board's box doesn't move down when the banner comes. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {settling ? (
          <BodySkeleton kind="board" className="flex min-h-0 flex-1 flex-col" />
        ) : (
          <>
            <StaleBanner platformId={platform.id} onOpen={setOpenId} />
            <div className="flex min-h-0 flex-1 flex-col">
              {emptyBase ? (
                <EmptyState
                  illustration="mail"
                  title="Відгуків поки немає"
                  hint="Додавайте кожен відгук — так стане видно, які завдання й тексти приносять контракти."
                  cta={{ label: 'Додати відгук', icon: Plus, onClick: onNew }}
                />
              ) : noResults ? (
                <NoResults
                  hint={`${capitalize(filterHint)} відгуків немає.`}
                  onReset={resetFilters}
                />
              ) : view === 'kanban' ? (
                <ProposalBoard
                  proposals={list}
                  currency={platform.currency}
                  creditsName={platform.creditsName}
                  onOpen={setOpenId}
                />
              ) : (
                <ProposalList
                  proposals={paged.items}
                  currency={platform.currency}
                  creditsName={platform.creditsName}
                  activeId={openId}
                  onOpen={setOpenId}
                  loading={paged.isLoading}
                  hasMore={paged.hasMore}
                  loadingMore={paged.loadingMore}
                  onLoadMore={paged.loadMore}
                />
              )}
            </div>
          </>
        )}
      </div>

      <ProposalEditorSheet
        proposalId={openId}
        platform={platform}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}
