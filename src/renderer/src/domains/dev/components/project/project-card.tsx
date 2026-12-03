import type { ReactElement } from 'react'
import { GitBranch, Star } from 'lucide-react'
import type { DevProject } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { fmtRelative, plural } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { devProjectMenu } from '../../model/menu'
import { CommitsBadge } from './commits-badge'
import { ProjectActions } from './project-actions'

/**
 * A local project: name (opens the sheet) and ★, its path, the last commit, what it is (framework, branch, changes),
 * then the actions row. A missing folder — the archived card with «Папку не знайдено» and no runs.
 */
export function ProjectCard({
  project: p,
  onOpen
}: {
  project: DevProject
  onOpen: () => void
}): ReactElement {
  const update = useApiMutation('devProjects', 'update')
  const git = p.git
  return (
    <RecordCard menu={bindMenu(devProjectMenu, p, { onOpen })} archived={!p.exists}>
      <RecordCard.Title onOpen={onOpen}>{p.name}</RecordCard.Title>
      <RecordCard.Menu>
        <Tooltip>
          <TooltipTrigger asChild>
            <Toggle
              size="icon-xs"
              pressed={p.favorite}
              onPressedChange={(favorite) => update.mutate({ id: p.id, patch: { favorite } })}
              aria-label="Обране"
              className="on:bg-transparent on:text-warn"
            >
              <Star className={cn(p.favorite && 'fill-current')} />
            </Toggle>
          </TooltipTrigger>
          <TooltipContent>{p.favorite ? 'Прибрати з обраного' : 'В обране'}</TooltipContent>
        </Tooltip>
      </RecordCard.Menu>
      <RecordCard.Description className="truncate text-meta">
        <span title={p.path}>{p.path}</span>
      </RecordCard.Description>
      <RecordCard.Body className="truncate text-caption text-muted-foreground">
        {git?.lastCommit && (
          <span title={git.lastCommit.message}>
            <span className="text-foreground">{git.lastCommit.message}</span> ·{' '}
            {fmtRelative(git.lastCommit.at)}
          </span>
        )}
        {!p.framework &&
          !p.packageManager &&
          !git &&
          'Не git-репозиторій, package.json не знайдено'}
      </RecordCard.Body>
      <RecordCard.Badges max={9}>
        {!p.exists && <Badge variant="warn">Папку не знайдено</Badge>}
        {p.running.length > 0 && <Badge variant="success">Запущено</Badge>}
        {/* Secondary facts stay quiet: an ink framework badge was the loudest thing on the card. */}
        {p.framework && <Badge variant="soft">{p.framework}</Badge>}
        {p.packageManager && <Badge variant="outline">{p.packageManager}</Badge>}
        {git?.branch && (
          <Badge variant="soft">
            <GitBranch /> {git.branch}
          </Badge>
        )}
        {!!git?.dirty && (
          <Badge variant="warn">
            {git.dirty} {plural(git.dirty, ['зміна', 'зміни', 'змін'])}
          </Badge>
        )}
        {!!git?.ahead && <CommitsBadge arrow="↑" n={git.ahead} what="не відправлено" />}
        {!!git?.behind && <CommitsBadge arrow="↓" n={git.behind} what="не отримано" />}
        {p.githubRepo && (
          <Button
            variant="link"
            size="xs"
            className="h-6 px-0 text-meta text-muted-foreground"
            onClick={() => openUrl(`https://github.com/${p.githubRepo}`)}
          >
            {p.githubRepo}
          </Button>
        )}
      </RecordCard.Badges>
      <RecordCard.Meta className="mt-4 flex-wrap gap-2">
        <ProjectActions project={p} />
      </RecordCard.Meta>
    </RecordCard>
  )
}
