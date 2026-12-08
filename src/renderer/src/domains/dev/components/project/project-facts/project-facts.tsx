import type { ReactElement } from 'react'
import { GitBranch } from 'lucide-react'
import type { DevProject } from '@shared/domain/dev'
import { plural } from '@/lib/format/format'
import { openUrl } from '@/lib/platform/open-url'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CommitsBadge } from '../commits-badge'

/**
 * The project card's badges (RecordCard.Badges, none folded): a missing folder and a running script first, then
 * what it is — framework, package manager, branch, uncommitted changes, commits both ways, its GitHub.
 */
export function ProjectFacts({ project: p }: { project: DevProject }): ReactElement {
  const git = p.git
  return (
    <>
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
      {!!git?.unsafeConfig.length && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="warn" tabIndex={0}>
              Git не запускається
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-72">
            У налаштуваннях цього репозиторію (.git/config) є команди, які git виконав би сам (
            {git.unsafeConfig.join(', ')}). Щоб не запустити чужий код, Vault читає лише гілку й
            останній коміт із файлів, без змін і лічильників комітів.
          </TooltipContent>
        </Tooltip>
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
    </>
  )
}
