import { useState, type ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import type { DevProject, RunningScript } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { IconAction } from '@/components/common/actions/icon-action'
import { LogView } from '../log-view'

/** Bottom panel: one tab per script run, under it the run's live log (state, tools and «Зупинити» are in the log). */
export function LogsPanel({
  runs,
  projects
}: {
  runs: RunningScript[]
  projects: DevProject[]
}): ReactElement {
  const [picked, setPicked] = useState<string | null>(null)
  const clear = useApiMutation('devProjects', 'clearFinished')

  // Derived, not synced in an effect: a cleared or finished-and-removed tab falls back to the first run.
  const run = runs.find((r) => r.runId === picked) ?? runs[0]
  const active = run?.runId ?? null
  const nameOf = (projectId: string): string =>
    projects.find((p) => p.id === projectId)?.name ?? 'Проєкт'

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 px-8 pt-2 pb-4">
      <div className="flex items-center gap-2">
        <Tabs value={active ?? ''} onValueChange={setPicked} className="min-w-0 flex-1">
          <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden group-data-[orientation=horizontal]/tabs:flex-nowrap">
            {runs.map((r) => (
              <TabsTrigger key={r.runId} value={r.runId} className="gap-1.5">
                {r.status === 'running' && (
                  <span className="size-1.5 animate-pulse rounded-full bg-lime" />
                )}
                <span className="max-w-40 truncate">{nameOf(r.projectId)}</span>
                <span className="text-muted-foreground">{r.script}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {runs.some((r) => r.status !== 'running') && (
          <IconAction
            label="Прибрати завершені"
            size="icon-sm"
            onClick={() => clear.mutate(undefined)}
          >
            <Trash2 />
          </IconAction>
        )}
      </div>
      {run && <LogView key={run.runId} run={run} className="flex-1" />}
    </div>
  )
}
