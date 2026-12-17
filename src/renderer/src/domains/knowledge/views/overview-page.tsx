/** «База знань» hub overview: summary per section + what needs attention. */
import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import { emptyBaseOptions, useApi, useApiMutation } from '@/api/query'
import { BodySkeleton, useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { plural } from '@/lib/format/format'
import { LoadError } from '@/components/common/feedback/load-error'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import { Skeleton } from '@/components/ui/skeleton'
import { KNOWLEDGE_TYPES, SECTIONS, OPEN_PROBLEMS_MAX, RECENT_MAX } from '../model/sections'
import { useCopyItem } from '../hooks/use-copy-item'
import { SectionCards } from '../components/section-cards'
import { RecentCard } from '../components/recent-card'
import { MostCopiedCard } from '../components/most-copied-card'
import { OpenProblemsCard } from '../components/open-problems-card'
import { WantLibrariesCard } from '../components/want-libraries-card'
import { useDelayedData, useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** The open / resolved count of an empty base. */
const NO_PROBLEMS = { open: 0, resolved: 0 }

export function KnowledgeOverviewPage(): ReactElement {
  const navigate = useNavigate()
  const dash = useApi('app', 'dashboard')
  // An empty base (the menu's counts): every card says so in a line at once, no stubs that would shrink to it.
  const none = useRouteBaseEmpty()
  const blank = emptyBaseOptions(none)
  const recentQuery = useApi('search', 'recent', 50, blank)
  const top = useApi('knowledge', 'mostCopied', 7, blank)
  const problems = useApi('problems', 'list', { resolved: false, limit: OPEN_PROBLEMS_MAX }, blank)
  const problemCounts = useApi('problems', 'counts', undefined, {
    placeholderData: none ? NO_PROBLEMS : undefined
  })
  const libs = useApi('libraries', 'list', { status: 'want', limit: 12 }, blank)
  // The cards' heights follow their lists: they come together after the route's skeleton, none grows after.
  const ready = [dash, recentQuery, top, problems, problemCounts, libs].every(
    (q) => q.data !== undefined || q.isError
  )
  const skeleton = useDelayedSkeleton(!ready)
  const createNote = useApiMutation('notes', 'create')
  const copy = useCopyItem()
  const recent = (recentQuery.data ?? [])
    .filter((r) => KNOWLEDGE_TYPES.has(r.type))
    .slice(0, RECENT_MAX)
  const counts = useDelayedData(dash.data?.counts)
  const total = SECTIONS.reduce((s, x) => s + (counts?.[x.type] ?? 0), 0)
  const allResolved =
    !!problemCounts.data && problemCounts.data.open === 0 && problemCounts.data.resolved > 0
  // Two a row on a page from 36rem, one when narrow (PageGrid).
  const lists = [...gridRow([6, 6]), ...gridRow([6, 6])]

  if (!dash.data && dash.isError)
    return (
      <LoadError title="Не вдалося завантажити «Базу знань»" onRetry={() => void dash.refetch()} />
    )

  const newNote = (): void => {
    if (createNote.isPending) return
    createNote.mutate(
      { title: 'Нова нотатка', folder: '' },
      { onSuccess: (n) => navigate(ENTITY_META.note.route(n.id)) }
    )
  }

  return (
    <Page>
      <PageHeader
        title="База знань"
        subtitle={
          // A stub until the counts come: the line is there from the first frame, nothing moves.
          !counts ? (
            <Skeleton inline className="h-3.5 w-104 max-w-full rounded-full" />
          ) : total ? (
            `${total} ${plural(total, ['запис', 'записи', 'записів'])} — нотатки, код, проблеми з рішеннями й матеріали в одному місці.`
          ) : (
            'Нотатки, код, проблеми з рішеннями й матеріали в одному місці.'
          )
        }
      />
      <PageBody>
        {skeleton ? (
          <BodySkeleton kind="overview" />
        ) : (
          <PageGrid className="stagger">
            <SectionCards counts={counts} />
            <RecentCard
              className={lists[0]}
              items={recent}
              expected={counts ? total : undefined}
              query={recentQuery}
              onNewNote={counts && total === 0 ? newNote : undefined}
              creating={createNote.isPending}
            />
            <MostCopiedCard
              className={lists[1]}
              items={top.data ?? []}
              query={top}
              onCopy={(x) => void copy(x)}
            />
            <OpenProblemsCard
              className={lists[2]}
              problems={problems.data ?? []}
              openCount={problemCounts.data?.open ?? 0}
              allResolved={allResolved}
              query={{
                isLoading: problems.isLoading || problemCounts.isLoading,
                isError: problems.isError,
                refetch: problems.refetch
              }}
            />
            <WantLibrariesCard className={lists[3]} libraries={libs.data ?? []} query={libs} />
          </PageGrid>
        )}
      </PageBody>
    </Page>
  )
}
