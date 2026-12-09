import type { ReactElement } from 'react'
import type { DevProject } from '@shared/domain/dev'
import { fmtRelative } from '@/lib/format/format'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { devProjectMenu } from '../../../model/menu'
import { ProjectActions } from '../project-actions'
import { ProjectFacts } from '../project-facts'
import { ProjectFavorite } from '../project-favorite'

/**
 * A local project: name (opens the sheet) and ★, its path, the last commit, what it is (ProjectFacts), then the
 * actions row. A missing folder — the archived card with «Папку не знайдено» and no runs.
 */
export function ProjectCard({
  project: p,
  onOpen
}: {
  project: DevProject
  onOpen: () => void
}): ReactElement {
  const commit = p.git?.lastCommit
  return (
    <RecordCard
      menu={bindMenu(devProjectMenu, p, { onOpen })}
      archived={!p.exists}
      data-flip-key={p.id}
    >
      <RecordCard.Title onOpen={onOpen}>{p.name}</RecordCard.Title>
      <RecordCard.Menu>
        <ProjectFavorite project={p} />
      </RecordCard.Menu>
      <RecordCard.Description className="text-meta">
        <span className="block truncate" title={p.path}>
          {p.path}
        </span>
      </RecordCard.Description>
      <RecordCard.Body className="truncate text-caption text-muted-foreground">
        {commit && (
          <span className="block truncate" title={commit.message}>
            <span className="text-foreground">{commit.message}</span> · {fmtRelative(commit.at)}
          </span>
        )}
        {!p.framework &&
          !p.packageManager &&
          !p.git &&
          'Не git-репозиторій, package.json не знайдено'}
      </RecordCard.Body>
      <RecordCard.Badges>
        <ProjectFacts project={p} />
      </RecordCard.Badges>
      <RecordCard.Meta className="mt-4 flex-wrap gap-2">
        <ProjectActions project={p} />
      </RecordCard.Meta>
    </RecordCard>
  )
}
