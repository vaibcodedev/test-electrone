import { useState, type ReactElement } from 'react'
import { CircleDot } from 'lucide-react'
import { useApi } from '@/api/query'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterChips } from '@/components/common/data/filter-chips'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { RepoSelect } from '../repo-select'
import { GithubLoadError } from '../github-load-error'
import { IssueRow } from '../issue-row'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

type IssueKind = 'issue' | 'pr'

/** Open issues and pull requests where you are the author, assignee or mentioned. */
export function IssuesTab({
  repo,
  onRepoChange
}: {
  repo: string | undefined
  onRepoChange: (repo: string | undefined) => void
}): ReactElement {
  const [kind, setKind] = useState<IssueKind | undefined>()
  const {
    data: issues,
    error,
    isLoading,
    refetch
  } = useApi('github', 'issues', { repo, force: false })
  const skeleton = useDelayedSkeleton(isLoading)
  const list = (issues ?? []).filter((i) => !kind || (kind === 'pr') === i.isPullRequest)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<IssueKind>
          allLabel="Усі"
          value={kind}
          onChange={setKind}
          options={[
            {
              value: 'issue',
              label: 'Issues',
              count: (issues ?? []).filter((i) => !i.isPullRequest).length
            },
            {
              value: 'pr',
              label: 'Pull requests',
              count: (issues ?? []).filter((i) => i.isPullRequest).length
            }
          ]}
        />
        <RepoSelect value={repo} onChange={onRepoChange} allLabel="Усі репозиторії" />
      </div>
      {skeleton ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : !issues && error ? (
        <GithubLoadError error={error} onRetry={() => void refetch()} />
      ) : list.length ? (
        <ItemGroup className="gap-1.5">
          {list.map((i) => (
            <IssueRow key={i.id} issue={i} />
          ))}
        </ItemGroup>
      ) : (
        <EmptyState
          icon={CircleDot}
          title="Відкритих задач немає"
          hint="Тут з’являться відкриті issues і pull requests, де ви автор, виконавець або вас згадано."
        />
      )}
    </div>
  )
}
