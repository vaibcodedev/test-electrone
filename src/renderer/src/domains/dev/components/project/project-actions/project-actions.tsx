import type { ReactElement } from 'react'
import {
  ChevronDown,
  Code2,
  ExternalLink,
  FolderOpen,
  Play,
  Square,
  TerminalSquare,
  Zap
} from 'lucide-react'
import type { DevProject } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { openUrl } from '@/lib/platform/open-url'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupSeparator } from '@/components/ui/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TimerButton } from '@/components/common/record/timer'
import { defaultScript, EDITOR_LABEL } from '../../../model/project'
import { IconAction } from '@/components/common/actions/icon-action'

const OPEN_IN = [
  { target: 'vscode', label: 'VS Code', icon: Code2 },
  { target: 'cursor', label: 'Cursor', icon: Zap },
  { target: 'terminal', label: 'Термінал', icon: TerminalSquare },
  { target: 'folder', label: 'Папка', icon: FolderOpen }
] as const

/**
 * The project card's bottom row: open in the editor (▾ — elsewhere), run or stop the main script, every script,
 * the timer and the running dev server's address. Neutral (subtle): the only lime on the page is «Додати проєкт».
 */
export function ProjectActions({ project: p }: { project: DevProject }): ReactElement {
  const open = useApiMutation('devProjects', 'open')
  const run = useApiMutation('devProjects', 'run')
  const stop = useApiMutation('devProjects', 'stop')
  const main = defaultScript(p)
  const mainRun = p.running.find((r) => r.script === main) ?? p.running[0]
  const url = p.running.find((r) => r.url)?.url
  const scripts = Object.keys(p.scripts)
  return (
    <>
      <ButtonGroup>
        <Button
          size="sm"
          variant="subtle"
          disabled={!p.exists}
          onClick={() => open.mutate({ projectId: p.id, target: p.editor })}
        >
          <Code2 /> {EDITOR_LABEL[p.editor]}
        </Button>
        <ButtonGroupSeparator className="bg-foreground/10" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconAction label="Відкрити в…" variant="subtle" size="icon-sm" disabled={!p.exists}>
              <ChevronDown />
            </IconAction>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              {OPEN_IN.map(({ target, label, icon: Icon }) => (
                <DropdownMenuItem
                  key={target}
                  onSelect={() => open.mutate({ projectId: p.id, target })}
                >
                  <Icon /> {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
      {mainRun ? (
        <Button size="sm" variant="outline" onClick={() => stop.mutate(mainRun.runId)}>
          <Square /> Зупинити {mainRun.script}
        </Button>
      ) : (
        main && (
          <Button
            size="sm"
            variant="subtle"
            disabled={!p.exists || run.isPending}
            onClick={() => run.mutate({ projectId: p.id, script: main })}
          >
            <Play className="text-success" /> {main}
          </Button>
        )
      )}
      {scripts.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="subtle" disabled={!p.exists}>
              Скрипти <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          {/* Fits the longest script name (up to max-w-96): «typechec…» four times said nothing. */}
          <DropdownMenuContent
            align="start"
            className="max-h-80 w-auto max-w-96 min-w-64 overflow-y-auto"
          >
            <DropdownMenuLabel>package.json</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {scripts.map((s) => {
                const r = p.running.find((x) => x.script === s)
                return (
                  <DropdownMenuItem
                    key={s}
                    onSelect={() =>
                      r ? stop.mutate(r.runId) : run.mutate({ projectId: p.id, script: s })
                    }
                    title={p.scripts[s]}
                  >
                    {r ? <Square /> : <Play />}
                    <span className="shrink-0 whitespace-nowrap">{s}</span>
                    <span className="ml-auto min-w-0 truncate font-mono text-meta text-muted-foreground">
                      {p.scripts[s]}
                    </span>
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <TimerButton target={{ type: 'devProject', id: p.id }} />
      {url && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="sm" variant="ghost" onClick={() => openUrl(url)}>
              <ExternalLink /> {url.replace(/^https?:\/\//, '')}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Відкрити в браузері</TooltipContent>
        </Tooltip>
      )}
    </>
  )
}
