import { useState, type ReactElement } from 'react'
import { useSearchParams } from 'react-router'
import { Briefcase, Plus, UserPlus, UserRound, type LucideIcon } from 'lucide-react'
import { PROJECT_STATUSES, type ProjectStatus, PROJECT_STATUS_LABEL } from '@shared/domain/crm'
import { useInfiniteApi } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualList, VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { countLabel } from '@/lib/format/format'
import { Page, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { NO_PLATFORM } from '../model/labels'
import { ClientDialog } from '../components/dialogs/client-dialog'
import { ProjectDialog } from '../components/dialogs/project-dialog'
import { ClientCard } from '../components/client/client-card'
import { CrmOverview } from '../components/crm-overview'
import { ProjectRow } from '../components/project/project-row'
import { usePlatforms } from '../hooks/use-platforms'
import { noResultsHint } from '@/components/common/data/filter-helpers'

type Tab = 'clients' | 'projects'

/** Filter value for clients/projects without a platform. */
const DIRECT = '__direct__'

export function ClientsPage(): ReactElement {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'projects' ? 'projects' : 'clients'
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ProjectStatus | undefined>()
  const [platformId, setPlatformId] = useState<string | undefined>()
  const platforms = usePlatforms()
  const [clientOpen, setClientOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  // Search and filters run on the server; both lists load in pages of 100 and are virtualized.
  const q = useDebounced(search.trim())
  const platform = platformId === DIRECT ? 'direct' : platformId
  const clientList = useInfiniteApi('clients', 'list', {
    search: q || undefined,
    platformId: platform
  })
  const projectList = useInfiniteApi('projects', 'list', {
    status,
    search: q || undefined,
    platformId: platform
  })
  const clients = clientList.items
  const projects = projectList.items
  const filtered = !!(search || platformId || (tab === 'projects' && status))
  const resetFilters = (): void => {
    setSearch('')
    setPlatformId(undefined)
    setStatus(undefined)
  }
  const noResults = (icon: LucideIcon): ReactElement => (
    <NoResults
      icon={icon}
      hint={noResultsHint(search, !!platformId || (tab === 'projects' && !!status))}
      onReset={resetFilters}
    />
  )
  // A new base: only the empty state and its one action — no zero tiles, counts or chips above it.
  const blank =
    !filtered &&
    !clientList.isLoading &&
    !projectList.isLoading &&
    !clients.length &&
    !projects.length
  // Platform chips filter something only when there is something. They don't depend on the open tab:
  // switching tabs must not make the row blink.
  const showPlatforms =
    platforms.length > 0 && (filtered || clients.length > 0 || projects.length > 0)

  const list = tab === 'clients' ? clientList : projectList
  const n = list.items.length
  const counted = (filtered && !list.isLoading) || n > 0
  // The count stands beside the title (one line less above the list); a new base gets the section's purpose instead.
  const title = counted ? (
    <>
      Клієнти й проєкти{' '}
      {/* Proportional digits: tabular ones in the display face spread «11» into «1 1». */}
      <span aria-hidden className="whitespace-nowrap text-muted-foreground">
        {list.hasMore ? `${n}+` : n}
      </span>
      <span className="sr-only">
        {`, ${countLabel(
          n,
          list.hasMore,
          tab === 'clients' ? ['клієнт', 'клієнти', 'клієнтів'] : ['проєкт', 'проєкти', 'проєктів']
        )}`}
      </span>
    </>
  ) : (
    'Клієнти й проєкти'
  )

  return (
    <Page>
      <PageHeader
        title={title}
        // Only over the empty base: a subtitle shown while loading and gone after it made the page jump.
        subtitle={blank ? 'Контакти, доступи й оплати клієнтів' : undefined}
        actions={
          <>
            <Button variant="soft" onClick={() => setClientOpen(true)}>
              <UserPlus /> Клієнт
            </Button>
            <Button variant="lime" onClick={() => setProjectOpen(true)}>
              <Plus /> Проєкт
            </Button>
          </>
        }
      >
        {!blank && <CrmOverview />}
        <FilterBar
          chips={
            <>
              <Segmented<Tab>
                size="sm"
                options={[
                  {
                    value: 'clients',
                    label: 'Клієнти',
                    count: blank || clientList.hasMore ? undefined : clients.length
                  },
                  {
                    value: 'projects',
                    label: 'Проєкти',
                    // The status filter is hidden on «Клієнти»: a count it narrowed would mislead.
                    count:
                      blank || projectList.hasMore || (tab === 'clients' && status)
                        ? undefined
                        : projects.length
                  }
                ]}
                value={tab}
                onChange={(v) =>
                  setParams(v === 'projects' ? { tab: 'projects' } : {}, { replace: true })
                }
              />
              {/* One button with a list, not a row of chips: platforms are the person's own records. */}
              {showPlatforms && (
                <ValueFilter
                  allLabel="Усі платформи"
                  searchPlaceholder="Знайти платформу…"
                  resetLabel="Скинути платформу"
                  options={[
                    ...platforms.map((p) => ({
                      value: p.id,
                      label: p.name,
                      // The same grey dot as a record whose platform has no colour (usePlatformLabel).
                      dot: p.color ?? 'var(--muted-foreground)'
                    })),
                    { value: DIRECT, label: NO_PLATFORM }
                  ]}
                  value={platformId}
                  onChange={setPlatformId}
                />
              )}
            </>
          }
          // Nothing to search in a tab without records; the tabs themselves stay.
          trailing={
            (search ||
              filtered ||
              !(tab === 'clients' ? clientList : projectList).showEmpty ||
              (tab === 'clients' ? clients : projects).length > 0) && (
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={tab === 'clients' ? 'Знайти клієнта' : 'Знайти проєкт'}
              />
            )
          }
          secondary={
            // No row of status chips over the empty state of a base without projects.
            tab === 'projects' &&
            (filtered || projectList.isLoading || projects.length > 0) && (
              <FilterChips<ProjectStatus>
                label="Статус проєкту"
                tone="neutral"
                allLabel="Усі статуси"
                options={PROJECT_STATUSES.map((s) => ({
                  value: s,
                  label: PROJECT_STATUS_LABEL[s]
                }))}
                value={status}
                onChange={setStatus}
              />
            )
          }
        />
      </PageHeader>
      <div className="flex min-h-0 flex-1 flex-col px-8 pb-6">
        {tab === 'clients' ? (
          <VirtualGrid
            items={clients}
            loading={clientList.isLoading}
            getKey={(c) => c.id}
            // Wide enough for the two money windows side by side (RecordCard.Figures stacks them below 16rem).
            minColumnWidth={300}
            rowHeight={176}
            hasMore={clientList.hasMore}
            loadingMore={clientList.loadingMore}
            onLoadMore={clientList.loadMore}
            renderItem={(c) => <ClientCard client={c} />}
            empty={
              !clientList.isLoading &&
              (filtered ? (
                noResults(UserRound)
              ) : (
                <EmptyState
                  illustration="boy"
                  title="Клієнтів поки немає"
                  hint="Додайте клієнта — до нього прив’яжуться проєкти, доступи й оплати."
                  cta={{ label: 'Додати клієнта', icon: Plus, onClick: () => setClientOpen(true) }}
                />
              ))
            }
          />
        ) : (
          <VirtualList
            items={projects}
            loading={projectList.isLoading}
            getKey={(p) => p.id}
            estimateSize={88}
            gap={8}
            hasMore={projectList.hasMore}
            loadingMore={projectList.loadingMore}
            onLoadMore={projectList.loadMore}
            renderItem={(p) => <ProjectRow project={p} />}
            empty={
              !projectList.isLoading &&
              (filtered ? (
                noResults(Briefcase)
              ) : (
                <EmptyState
                  illustration="new-folder"
                  title="Проєктів поки немає"
                  hint="Проєкт зберігає оплати, доступи, посилання на стенди й облік часу."
                  cta={{
                    label: 'Створити проєкт',
                    icon: Plus,
                    onClick: () => setProjectOpen(true)
                  }}
                />
              ))
            }
          />
        )}
      </div>
      <ClientDialog open={clientOpen} onOpenChange={setClientOpen} />
      <ProjectDialog open={projectOpen} onOpenChange={setProjectOpen} />
    </Page>
  )
}
