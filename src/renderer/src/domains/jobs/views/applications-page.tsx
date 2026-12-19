import { useMemo, useState, type ReactElement } from 'react'
import { FileUser, Kanban, List } from 'lucide-react'
import { naturalCompare } from '@shared/natural-sort'
import { emptyBaseOptions, useApi, useInfiniteApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { useUi } from '@/stores/ui-store'
import { Page, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { TagFilter } from '@/components/common/record/tags'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { ValueFilter } from '@/components/common/data/value-filter'
import { ApplicationBoard } from '../components/applications/application-board'
import { ApplicationList } from '../components/applications/application-list'
import { ApplicationEditorSheet } from '../components/applications/application-editor-sheet'
import { ScheduleStageHost } from '../components/applications/schedule-stage'
import { NewApplicationButton } from '../components/applications/new-application-button'
import { FollowUpBanner } from '../components/applications/follow-up-banner'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

type View = 'kanban' | 'list'

/** «Вакансии»: kanban/list of job applications with filters, follow-up banner and the editor sheet. */
export function ApplicationsPage(): ReactElement {
  const view = (useUi((s) => s.views.applications) as View | undefined) ?? 'kanban'
  const setView = useUi((s) => s.setView)
  const [search, setSearch] = useState('')
  const [boardId, setBoardId] = useState<string | undefined>()
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [resumeId, setResumeId] = useState<string | null>(null)
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const [openId, setOpenId] = useOpenParam()
  // Each kept while its data is (a fresh `[]` per render while loading would redraw the filters every time).
  const { data: boardsData } = useApi('jobs', 'boards', { includeInactive: true })
  const boards = useMemo(() => boardsData ?? [], [boardsData])
  const { data: companiesData } = useApi('jobs', 'companies')
  const companies = useMemo(() => companiesData ?? [], [companiesData])
  const { data: resumesData } = useApi('jobs', 'resumes')
  const resumes = useMemo(() => resumesData ?? [], [resumesData])
  const q = useDebounced(search.trim())
  const base = {
    search: q || undefined,
    companyId: companyId ?? undefined,
    resumeId: resumeId ?? undefined,
    tagId,
    boardId,
    favorite: favorite || undefined
  }
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  // Kanban needs every card of the filter; the list view pages through the server. Both filter on the server.
  const kanban = useApi('jobs', 'list', base, {
    enabled: view === 'kanban',
    ...emptyBaseOptions(baseEmpty)
  })
  const paged = useInfiniteApi('jobs', 'list', base, { empty: baseEmpty })
  // The whole history: the default 90 days made old boards vanish from the filter.
  const { data: stats } = useApi('jobs', 'stats', { from: 0 })

  // Board chips: only boards with applications (sent ones — «Збережено» doesn't count) plus the chosen one.
  const boardChips = useMemo(() => {
    const applied = new Map((stats?.byBoard ?? []).map((r) => [r.key, r.applied]))
    return boards
      .filter((b) => (applied.get(b.id) ?? 0) > 0 || b.id === boardId)
      .map((b) => ({ value: b.id, label: b.name, count: applied.get(b.id) ?? 0 }))
  }, [boards, stats, boardId])

  const list = kanban.data ?? []
  const isLoading = view === 'kanban' ? kanban.isLoading : paged.isLoading
  const total = view === 'kanban' ? list.length : paged.items.length
  const filtered = !!(search || boardId || companyId || resumeId || tagId || favorite)
  // No vacancies at all, not «the filters hide them»: no filter row, and the empty state of the section.
  const emptyBase = !isLoading && total === 0 && !filtered
  // What is really narrowing the list, for the «Нічого не знайдено» hint.
  const conditions = [
    search.trim() && `за запитом «${search.trim()}»`,
    boardId && `на сайті «${boards.find((b) => b.id === boardId)?.name ?? ''}»`,
    companyId && `у компанії «${companies.find((c) => c.id === companyId)?.name ?? ''}»`,
    resumeId && `із резюме «${resumes.find((r) => r.id === resumeId)?.title ?? ''}»`,
    tagId && 'з вибраною міткою',
    favorite && 'серед обраних'
  ].filter((c): c is string => !!c)
  const resetFilters = (): void => {
    setSearch('')
    setBoardId(undefined)
    setCompanyId(null)
    setResumeId(null)
    setTagId(undefined)
    setFavorite(false)
  }

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <Segmented
          value={view}
          onChange={(v) => setView('applications', v)}
          options={[
            { value: 'kanban', label: <Kanban />, title: 'Канбан' },
            { value: 'list', label: <List />, title: 'Список' }
          ]}
        />
        <NewApplicationButton onCreated={(a) => setOpenId(a.id)} />
      </>
    ),
    [setOpenId, setView, view]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        emptyBase={emptyBase}
        chips={
          // No «Djinni 0 · DOU 0» row above an empty base.
          boardChips.length > 0 &&
          (total > 0 || filtered) && (
            <FilterChips
              options={boardChips}
              value={boardId}
              onChange={setBoardId}
              allLabel="Усі сайти"
              label="Сайт"
            />
          )
        }
        trailing={
          <>
            <FavoriteFilter type="application" value={favorite} onChange={setFavorite} />
            <TagFilter entityType="application" value={tagId} onChange={setTagId} />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Посада, компанія, нотатки"
            />
          </>
        }
        secondary={
          (companies.length > 0 || resumes.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {/* The person adds companies and résumés without limit: a searchable list, not a plain select. */}
              <ValueFilter
                value={companyId ?? undefined}
                onChange={(v) => setCompanyId(v ?? null)}
                options={companies
                  .map((c) => ({ value: c.id, label: c.name }))
                  .sort((a, b) => naturalCompare(a.label, b.label))}
                allLabel="Усі компанії"
                searchPlaceholder="Знайти компанію…"
                resetLabel="Скинути компанію"
              />
              <ValueFilter
                value={resumeId ?? undefined}
                onChange={(v) => setResumeId(v ?? null)}
                options={resumes
                  .map((r) => ({ value: r.id, label: r.title }))
                  .sort((a, b) => naturalCompare(a.label, b.label))}
                allLabel="Будь-яке резюме"
                searchPlaceholder="Знайти резюме…"
                resetLabel="Скинути резюме"
              />
            </div>
          )
        }
      />
    ),
    [
      boardChips,
      boardId,
      companies,
      companyId,
      emptyBase,
      favorite,
      filtered,
      resumeId,
      resumes,
      search,
      tagId,
      total
    ]
  )
  return (
    <Page>
      <PageHeader
        title="Вакансії"
        subtitle={
          view === 'kanban'
            ? 'Перетягуйте картки між колонками. Співбесіди й тестові завдання автоматично потрапляють у календар.'
            : 'Усі вакансії з етапами й зарплатою. Співбесіди й тестові автоматично потрапляють у календар.'
        }
        actions={actions}
      >
        {toolbar}
      </PageHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 px-8 pb-6">
        <FollowUpBanner onOpen={setOpenId} />
        <div className="flex min-h-0 flex-1 flex-col">
          {emptyBase ? (
            <EmptyState
              illustration="file-text"
              title="Вакансій поки немає"
              hint="Додавайте кожну вакансію, на яку відгукнулися: так видно, які сайти й версії резюме дають відповіді."
              action={
                <NewApplicationButton
                  variant="soft"
                  label="Додати вакансію"
                  onCreated={(a) => setOpenId(a.id)}
                />
              }
            />
          ) : !isLoading && total === 0 ? (
            // Not empty columns «0 / Перетягніть сюди картку»: the vacancies exist, the filters hide them.
            <NoResults
              icon={FileUser}
              hint={`Вакансій ${conditions.join(' і ')} немає.`}
              onReset={resetFilters}
            />
          ) : view === 'kanban' ? (
            <ApplicationBoard applications={list} boards={boards} onOpen={setOpenId} />
          ) : (
            <ApplicationList
              applications={paged.items}
              boards={boards}
              activeId={openId}
              onOpen={setOpenId}
              loading={paged.isLoading}
              hasMore={paged.hasMore}
              loadingMore={paged.loadingMore}
              onLoadMore={paged.loadMore}
            />
          )}
        </div>
      </div>

      <ApplicationEditorSheet applicationId={openId} onClose={() => setOpenId(null)} />
      <ScheduleStageHost />
    </Page>
  )
}
