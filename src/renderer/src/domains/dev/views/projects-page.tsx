import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react'
import { FolderGit2, FolderInput, FolderPlus, FolderSearch, Star } from 'lucide-react'
import { emptyBaseOptions, invalidateAll, useApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { FilterChips } from '@/components/common/data/filter-chips'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { useReorderGlide } from '@/hooks/ui/use-reorder-glide'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { useMainEvent } from '@/api/events'
import { useDroppedFiles } from '@/hooks/ui/use-file-drop'
import { DropOverlay } from '@/components/common/media/drop-overlay'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ProjectCard } from '../components/project/project-card'
import { ProjectSheet } from '../components/project/project-sheet'
import { ScanImportDialog } from '../components/project/scan-import-dialog'
import { LogsPanel } from '../components/project/logs-panel'
import { useProjectImport } from '../hooks/use-project-import'
import { noResultsHint, presentChips } from '@/components/common/data/filter-helpers'

const ONLY = ['favorite', 'running'] as const
/** Stable empty lists (a fresh `[]` per render would draw the header and the cards again). */
const NO_PROJECTS: ItemOf<'devProjects', 'list'>[] = []
const NO_RUNS: ItemOf<'devProjects', 'runs'>[] = []
const ONLY_LABEL: Record<(typeof ONLY)[number], string> = {
  favorite: 'Обрані',
  running: 'Запущені'
}

/** «Мои проекты»: local repos with editor buttons, script runner and live logs. */
export function DevProjectsPage(): ReactElement {
  // No projects yet (the menu's counts): the empty state at once, no skeleton.
  const query = useInPlaceApi('devProjects', 'list', undefined, {
    refetchInterval: 30_000,
    ...emptyBaseOptions(useRouteBaseEmpty())
  })
  const { data: projects = NO_PROJECTS, isLoading } = query
  const skeleton = useDelayedSkeleton(isLoading)
  const { data: runs = NO_RUNS } = useApi('devProjects', 'runs')
  const [openId, setOpen] = useOpenParam()
  const [search, setSearch] = useState('')
  const [only, setOnly] = useState<(typeof ONLY)[number] | undefined>()
  const { scan, closeScan, addProject, importFolder, importDropped } = useProjectImport()
  // Folders from Explorer: a repository is added at once, a folder of repositories opens the import dialog.
  const drop = useDroppedFiles(
    (files) => void importDropped(files.map((f) => window.vault.pathForFile(f)).filter(Boolean))
  )

  // Process started/stopped/url detected → refresh cards and run tabs.
  const onStatus = useCallback(() => invalidateAll(), [])
  useMainEvent('dev:status', onStatus)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter(
      (p) =>
        (only !== 'favorite' || p.favorite) &&
        (only !== 'running' || p.running.length > 0) &&
        (!q ||
          [p.name, p.path, p.framework ?? '', p.githubRepo].some((v) =>
            v.toLowerCase().includes(q)
          ))
    )
  }, [projects, search, only])
  // A favourite goes to the front: the cards glide to their new places instead of jumping.
  const grid = useRef<HTMLDivElement>(null)
  useReorderGlide(grid, filtered.map((p) => p.id).join(','))
  const onlyChips = useMemo(
    () =>
      presentChips(
        ONLY,
        {
          favorite: projects.filter((p) => p.favorite).length,
          running: projects.filter((p) => p.running.length > 0).length
        },
        (v) => ONLY_LABEL[v],
        only
      ),
    [projects, only]
  )

  const resetFilters = useCallback((): void => {
    setSearch('')
    setOnly(undefined)
  }, [])

  // The body, the header and the logs keep their elements between renders: opening a project (a sheet over the
  // page, ?open=) draws none of them again.
  const list = useMemo(
    () => (
      <PageBody className="h-full">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити проєкти" onRetry={query.retry} />
        ) : skeleton ? (
          // Cards of the real grid (the page header is already there): no blank body while loading.
          <SkeletonReveal className="grid grid-cols-[repeat(auto-fill,minmax(min(480px,100%),1fr))] gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <CardSkeleton key={i} height={200} />
            ))}
          </SkeletonReveal>
        ) : projects.length === 0 ? (
          // «Додати проєкт» (lime, N) is in the header: the empty state offers the other way in.
          <EmptyState
            illustration="computer"
            title="Додайте свої проєкти"
            hint="Вкажіть папку, де лежать усі репозиторії, або перетягніть її сюди — Vault знайде package.json і .git, покаже гілку й запустить dev-сервер."
            cta={{
              label: 'Імпорт із папки',
              icon: FolderSearch,
              onClick: () => void importFolder()
            }}
          />
        ) : filtered.length === 0 ? (
          only === 'favorite' && !search.trim() ? (
            <EmptyState
              icon={Star}
              title="Обраних поки немає"
              hint="Натисніть зірочку на картці проєкту — він з’явиться тут."
            />
          ) : (
            <NoResults
              icon={FolderGit2}
              hint={noResultsHint(search, !!only)}
              onReset={resetFilters}
            />
          )
        ) : (
          <div
            ref={grid}
            className="stagger grid grid-cols-[repeat(auto-fill,minmax(min(480px,100%),1fr))] gap-3"
          >
            {filtered.map((p) => (
              <ProjectCard key={p.id} project={p} onOpen={() => setOpen(p.id)} />
            ))}
          </div>
        )}
      </PageBody>
    ),
    [
      filtered,
      importFolder,
      only,
      projects.length,
      query.failed,
      query.retry,
      resetFilters,
      search,
      setOpen,
      skeleton
    ]
  )
  const hasProjects = projects.length > 0
  const actions = useMemo(
    () => (
      <>
        {/* On an empty page the same action is the empty state's button. */}
        {hasProjects && (
          // Both buttons start with a folder picker: the tooltip says this one adds every repository inside.
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="soft" onClick={() => void importFolder()}>
                <FolderSearch /> Імпорт із папки
              </Button>
            </TooltipTrigger>
            <TooltipContent>Знайти всі репозиторії в папці</TooltipContent>
          </Tooltip>
        )}
        {/* Named by the result: one folder becomes one project (the toast says «Додано проєкт …»). */}
        <Button variant="lime" onClick={() => void addProject()}>
          <FolderPlus /> Додати проєкт
        </Button>
      </>
    ),
    [addProject, hasProjects, importFolder]
  )
  const emptyBase = !isLoading && !hasProjects && !search && !only
  const toolbar = useMemo(
    () => (
      // Nothing to filter on an empty base: the row keeps its place unseen (also while loading).
      <FilterBar
        emptyBase={emptyBase}
        chips={
          onlyChips.length > 0 && (
            <FilterChips
              label="Показати"
              allLabel="Усі"
              value={only}
              onChange={setOnly}
              options={onlyChips}
            />
          )
        }
        trailing={<SearchInput value={search} onChange={setSearch} placeholder="Знайти проєкт" />}
      />
    ),
    [emptyBase, only, onlyChips, search]
  )
  const logs = useMemo(() => <LogsPanel runs={runs} projects={projects} />, [runs, projects])

  return (
    <Page className="relative">
      <div {...drop.props} className="flex min-h-0 flex-1 flex-col">
        <DropOverlay show={drop.isOver} icon={FolderInput} label="Відпустіть, щоб додати проєкти" />
        <PageHeader
          title="Локальні проєкти"
          subtitle="Локальні репозиторії: відкрити в редакторі, запустити скрипт, переглянути лог."
          actions={actions}
        >
          {toolbar}
        </PageHeader>

        {runs.length > 0 ? (
          <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
            <ResizablePanel defaultSize="55%" minSize="25%" className="flex min-h-0 flex-col">
              {list}
            </ResizablePanel>
            <ResizableHandle aria-label="Ширина списку проєктів" withHandle />
            <ResizablePanel defaultSize="45%" minSize="15%" className="flex min-h-0 flex-col">
              {logs}
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          list
        )}
      </div>

      <ProjectSheet
        project={projects.find((p) => p.id === openId) ?? null}
        onClose={() => setOpen(null)}
      />
      <ScanImportDialog scan={scan} onClose={closeScan} />
    </Page>
  )
}
